import { app, BrowserWindow, Menu, dialog, Notification, Tray, clipboard, ipcMain, nativeImage, net, screen, session, shell } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './src/store.js';
import { createLogger } from './src/logs.js';
import { buildSupportInfo } from './src/support.js';
import { createEngineClient } from './src/engine-client.js';
import { isAllowedLink } from './src/links.js';
import { loadBounds, saveBounds, fitBounds } from './src/window-state.js';
import { tMain } from './src/i18n-main.js';
import { checkForUpdate, pageUrl, downloadInstaller, sweepPartials, bannerState, remindLaterState, skipVersionState, makeSafetyCopy, installPlan, whatsNew, startupKind } from './src/updater.js';
import { buildExport, prepareImport, backupFileName, MAX_BACKUP_BYTES } from './src/backup.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const logger = createLogger({ dir: path.join(app.getPath('userData'), 'logs'), prefix: 'audio-monitor-router' });
logger.prune();
process.on('uncaughtExceptionMonitor', (err) => logger.log('error', `uncaught: ${err?.message || err}`, 'main'));

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => showWindow());

let win = null;
let tray = null;
let quitting = false;
let engine = null;
let restarts = [];
const startHidden = process.argv.includes('--hidden');       // set by the start-at-login entry

const store = createStore(path.join(app.getPath('userData'), 'settings.json'));
const send = (channel, data) => { if (win && !win.isDestroyed()) win.webContents.send(channel, data); };

// ---- the audio engine: a separate process (see docs/PROTOCOL.md) ----
function engineCommand() {
  const bundled = path.join(process.resourcesPath || '', 'engine', process.platform === 'win32' ? 'amr-engine.exe' : 'amr-engine');
  if (app.isPackaged && fs.existsSync(bundled)) return { command: bundled, args: [], cwd: path.dirname(bundled) };
  return { command: process.platform === 'win32' ? 'python' : 'python3', args: ['-m', 'amr_engine'], cwd: path.join(__dirname, 'engine') };
}

function startEngine() {
  const c = engineCommand();
  engine = createEngineClient({
    ...c,
    onLog: (level, msg) => logger.log(level, msg, 'engine'),
    onEvent: (ev) => {
      if (ev.event === 'route_warning') logger.log('warn', `buffer: ${ev.underruns} underruns, ${ev.overruns} overruns`, 'route');
      if (ev.event === 'route_stopped' && ev.reason === 'device_gone') logger.log('warn', 'a device was disconnected', 'route');
      if (ev.event === 'engine_down') {
        logger.log('error', `engine down: ${ev.reason} ${ev.detail || ''}`, 'engine');
        // a crashed engine is restarted, at most 5 times a minute
        const now = Date.now();
        restarts = restarts.filter((t) => now - t < 60_000);
        if (ev.reason === 'exit' && restarts.length < 5) {
          restarts.push(now);
          send('engine:event', ev);
          setTimeout(startEngine, 1000);
          return;
        }
        if (ev.reason === 'exit') ev = { ...ev, reason: 'failed' };   // gave up: the page shows the cause, not "restarting"
      }
      send('engine:event', ev);
    },
  });
  engine.start();
}

// ---- window ----
const boundsFile = path.join(app.getPath('userData'), 'window.json');

function createWindow({ show = true } = {}) {
  const saved = fitBounds(loadBounds(boundsFile), screen.getAllDisplays().map((d) => d.workArea));
  win = new BrowserWindow({
    width: 1100, height: 640, ...(saved || {}), minWidth: 620, minHeight: 420, title: 'Audio Monitor Router', backgroundColor: '#17191d', show,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  let timer;
  const remember = () => { clearTimeout(timer); timer = setTimeout(() => { if (win && !win.isDestroyed() && !win.isMinimized() && !win.isMaximized()) saveBounds(boundsFile, win.getBounds()); }, 500); };
  win.on('resize', remember);
  win.on('move', remember);

  // closing the window keeps the app (and the listening) running in the notification area, unless the user chose otherwise
  win.on('close', (e) => {
    if (quitting || !store.get().closeToTray || !tray) return;
    e.preventDefault();
    win.hide();
    if (store.get().trayNotice) {
      const lang = store.get().language;
      // a dialog, as in the other OnAir Garage apps (COMMON-FEATURES 5.5): a system notice is often hidden by Windows;
      // it comes at every close until the user ticks "Don't show again" (Settings → General brings it back)
      dialog.showMessageBox({ type: 'info', title: 'Audio Monitor Router', message: tMain(lang, 'tray.noticeTitle'), detail: tMain(lang, 'tray.noticeBody'), buttons: ['OK'], checkboxLabel: tMain(lang, 'tray.noticeDontShow'), checkboxChecked: false })
        .then((r) => { if (r.checkboxChecked) send('settings:changed', store.update({ trayNotice: false })); })
        .catch(() => {});
    }
  });
  win.on('closed', () => { win = null; });
}

function showWindow() {
  if (!win) { createWindow(); return; }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function buildTray() {
  const lang = store.get().language;
  if (!tray) {
    const img = nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon.png')).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.on('click', showWindow);
  }
  tray.setToolTip(tMain(lang, 'tray.tooltip'));
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: tMain(lang, 'tray.open'), click: showWindow },
    { type: 'separator' },
    { label: tMain(lang, 'tray.quit'), click: () => { quitting = true; app.quit(); } },
  ]));
}

// start at login: off until the user switches it on; it starts hidden, in the notification area
function applyLoginItem() {
  if (!app.isPackaged || process.platform === 'linux') return;
  try { app.setLoginItemSettings({ openAtLogin: store.get().startAtLogin, args: ['--hidden'] }); } catch { /* not allowed on this system */ }
}

// ---- messages from the page ----
ipcMain.handle('settings:get', () => store.get());
ipcMain.handle('settings:update', (_e, patch) => {
  const before = store.get();
  const next = store.update(patch && typeof patch === 'object' ? patch : {});
  if (next.startAtLogin !== before.startAtLogin) applyLoginItem();
  if (next.language !== before.language && tray) buildTray();
  return next;
});
ipcMain.on('engine:send', (_e, cmd) => { if (engine) engine.send(cmd); });
ipcMain.handle('links:open', (_e, url) => {
  if (!isAllowedLink(url)) return false;
  shell.openExternal(url);
  return true;
});
ipcMain.handle('clipboard:write', (_e, text) => { clipboard.writeText(String(text).slice(0, 4000)); return true; });
ipcMain.handle('app:info', () => ({ version: app.getVersion(), system: `${process.platform} ${process.arch}` }));
ipcMain.handle('app:support-info', () => buildSupportInfo({
  app: 'Audio Monitor Router', version: app.getVersion(), electron: process.versions.electron, chrome: process.versions.chrome,
  platform: process.platform, arch: process.arch, osRelease: os.release(), language: store.get().language,
  lastCheck: store.get().updateState.lastCheck, lastError: logger.entries().filter((e) => e.level === 'error').pop() || null, home: os.homedir(),
}));
ipcMain.handle('logs:open', () => shell.openPath(path.join(app.getPath('userData'), 'logs')));

// ---- backup and restore (apps/COMMON-FEATURES.md, section 3) ----
ipcMain.handle('backup:export', async () => {
  const lang = store.get().language;
  const res = await dialog.showSaveDialog(win, {
    title: tMain(lang, 'backup.exportTitle'),
    defaultPath: path.join(app.getPath('documents'), backupFileName()),
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };
  try {
    fs.writeFileSync(res.filePath, JSON.stringify(buildExport(store.get()), null, 2), 'utf8');
    logger.log('info', 'backup exported', 'backup');
    return { ok: true };
  } catch (err) {
    logger.log('error', `backup export failed: ${err.code || 'error'}`, 'backup');
    return { ok: false, error: 'write' };
  }
});

ipcMain.handle('backup:import', async () => {
  const lang = store.get().language;
  const res = await dialog.showOpenDialog(win, { title: tMain(lang, 'backup.importTitle'), properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (res.canceled || !res.filePaths[0]) return { ok: false, canceled: true };
  try {
    const file = res.filePaths[0];
    if (fs.statSync(file).size > MAX_BACKUP_BYTES) return { ok: false, error: 'too-big' };
    const raw = fs.readFileSync(file, 'utf8');
    const check = prepareImport(raw, store.get());
    if (!check.ok) { logger.log('warn', `backup import refused: ${check.error}`, 'backup'); return { ok: false, error: check.error }; }
    const { response } = await dialog.showMessageBox(win, {
      type: 'question', message: tMain(lang, 'backup.modeMessage'), detail: tMain(lang, 'backup.modeDetail'),
      buttons: [tMain(lang, 'backup.replace'), tMain(lang, 'backup.add'), tMain(lang, 'backup.cancel')], defaultId: 1, cancelId: 2,
    });
    if (response === 2) return { ok: false, canceled: true };
    const plan = prepareImport(raw, store.get(), { mode: response === 0 ? 'replace' : 'add' });
    const before = store.get();
    const next = store.replace(plan.settings);
    if (next.startAtLogin !== before.startAtLogin) applyLoginItem();
    if (tray) buildTray();
    logger.log('info', `backup imported (${plan.mode})`, 'backup');
    return { ok: true, mode: plan.mode, added: plan.added, missing: plan.missing, settings: next };
  } catch (err) {
    logger.log('warn', 'backup import refused: unreadable', 'backup');
    return { ok: false, error: 'invalid' };
  }
});

// ---- guided update (apps/COMMON-FEATURES.md, section 4) ----
let lastUpdateInfo = null;
let downloadedInstaller = null;   // { version, file }
let installerDownload = null;
let downloadAbort = null;
let startKind = 'same';
const downloadsDir = () => app.getPath('downloads');
const updateState = () => store.get().updateState;
const setUpdateState = (patch) => store.update({ updateState: { ...updateState(), ...patch } });

// what the page may see of a check: no download addresses, only what it needs to draw the notice
const publicInfo = (info) => info && {
  ok: info.ok, current: info.current, latest: info.latest, available: !!info.available,
  notes: info.notes || '', canInstall: !!(info.installer && info.sumsUrl), installerName: info.installer?.name || '', error: info.ok ? '' : String(info.error || ''),
};

function updateView(info) {
  const ready = downloadedInstaller && info?.available && downloadedInstaller.version === info.latest && fs.existsSync(downloadedInstaller.file);
  return {
    info: publicInfo(info), banner: bannerState(info, updateState()), lastCheck: updateState().lastCheck,
    downloading: !!installerDownload, downloaded: ready ? path.basename(downloadedInstaller.file) : null,
  };
}

async function runUpdateCheck({ manual = false } = {}) {
  const info = await checkForUpdate({ current: app.getVersion(), fetchFn: net.fetch });
  if (info.ok) lastUpdateInfo = info;
  setUpdateState({ lastCheck: { at: Date.now(), ok: !!info.ok, error: info.ok ? '' : String(info.error || '').slice(0, 200) } });
  logger.log(info.ok ? 'info' : 'warn', info.ok ? `update check: ${info.available ? `${info.latest} available` : 'up to date'}` : `update check failed: ${info.error}`, 'update');
  const view = updateView(info);
  if (!manual && view.banner === 'show') send('update:available', view);
  return view;
}

ipcMain.handle('update:check', () => runUpdateCheck({ manual: true }));
ipcMain.handle('update:status', () => updateView(lastUpdateInfo));
ipcMain.handle('update:page', () => pageUrl(undefined, store.get().language));   // the app's page on the site, not the GitHub release

ipcMain.handle('update:download', async () => {
  const info = lastUpdateInfo;
  if (!info?.available) return { ok: false, error: 'no-update' };
  if (downloadedInstaller?.version === info.latest && fs.existsSync(downloadedInstaller.file)) return { ok: true, version: info.latest };
  if (!installerDownload) {
    sweepPartials(downloadsDir());   // a .part left by a download that was cut off earlier goes first
    downloadAbort = new AbortController();
    installerDownload = downloadInstaller({ info, dir: downloadsDir(), fetchFn: net.fetch, current: app.getVersion(), signal: downloadAbort.signal, onProgress: (received, total) => send('update:progress', { received, total }) })
      .then((file) => {
        downloadedInstaller = { version: info.latest, file };
        logger.log('info', `update ${info.latest} downloaded and verified (SHA-256)`, 'update');
        return { ok: true, version: info.latest };
      })
      .catch((err) => {
        if (!err.cancelled) logger.log('warn', `update download failed: ${err.message}`, 'update');
        return { ok: false, error: err.message };
      })
      .finally(() => { installerDownload = null; downloadAbort = null; });
  }
  return installerDownload;
});
ipcMain.handle('update:cancel', () => { downloadAbort?.abort(); return true; });
ipcMain.handle('update:remind', () => { setUpdateState(remindLaterState(updateState())); return updateView(lastUpdateInfo); });
ipcMain.handle('update:skip', () => { setUpdateState(skipVersionState(updateState(), lastUpdateInfo?.latest)); return updateView(lastUpdateInfo); });

// "Close and install": while routes are running the user is asked first (the routing stops until the app is open again);
// a safety copy of the settings is made before anything else.
ipcMain.handle('update:install', async (_e, opts) => {
  const d = downloadedInstaller;
  if (!d || !fs.existsSync(d.file)) return { ok: false, error: 'no-installer' };
  if (opts?.busy) {
    const lang = store.get().language;
    const { response } = await dialog.showMessageBox(win, {
      type: 'warning', message: tMain(lang, 'update.busyMessage'), detail: tMain(lang, 'update.busyDetail'),
      buttons: [tMain(lang, 'update.installAnyway'), tMain(lang, 'backup.cancel')], defaultId: 1, cancelId: 1,
    });
    if (response !== 0) return { ok: false, error: 'busy' };
  }
  try {
    makeSafetyCopy({ file: store.file, dir: path.join(app.getPath('userData'), 'backups'), version: lastUpdateInfo?.current || app.getVersion() });
  } catch (err) {
    logger.log('error', `safety copy failed: ${err.code || 'error'}`, 'update');
    return { ok: false, error: 'safety-copy' };
  }
  const plan = installPlan(process.platform, d.file);
  logger.log('info', `installing update ${d.version} (${plan.kind})`, 'update');
  if (plan.kind === 'run-installer') {
    quitting = true;                  // the app really quits: no hiding in the tray
    spawn(plan.file, [], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => app.quit(), 500);
  } else if (plan.kind === 'open-image') {
    await shell.openPath(plan.file);
  } else {
    shell.showItemInFolder(plan.file);
  }
  return { ok: true, hint: plan.hint || '' };
});

// after an update: the bullets of this version from the bundled CHANGELOG.md, shown once
ipcMain.handle('whatsnew:get', () => {
  if (startKind !== 'updated') return null;
  try {
    return whatsNew(fs.readFileSync(path.join(__dirname, 'CHANGELOG.md'), 'utf8'), app.getVersion());
  } catch {
    return null;
  }
});
ipcMain.handle('whatsnew:seen', () => { startKind = 'same'; store.update({ lastSeenVersion: app.getVersion() }); return true; });

app.whenReady().then(() => {
  startKind = startupKind(store.get().lastSeenVersion, app.getVersion(), store.hadFile());
  if (startKind === 'first') store.update({ lastSeenVersion: app.getVersion() });
  const stale = sweepPartials(downloadsDir());
  if (stale.length) logger.log('info', `removed ${stale.length} unfinished installer download(s) left by an earlier run`, 'update');
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  startEngine();
  buildTray();
  createWindow({ show: !startHidden });
  applyLoginItem();
  app.on('activate', showWindow);
  // the check runs 15 s after the start and then every 24 h; it can be switched off in Settings → Updates
  setTimeout(() => { if (store.get().checkUpdates) runUpdateCheck(); }, 15_000);
  setInterval(() => { if (store.get().checkUpdates) runUpdateCheck(); }, 24 * 3600_000);
});

app.on('before-quit', () => { quitting = true; downloadAbort?.abort(); if (engine) engine.stop(); });   // a download cut off here would leave a .part
app.on('window-all-closed', () => { if (process.platform !== 'darwin') { quitting = true; app.quit(); } });   // only reached when closing is allowed to quit
