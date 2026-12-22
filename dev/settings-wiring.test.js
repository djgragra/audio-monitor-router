import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('Settings has the common tabs in the common order (COMMON-FEATURES 5.1), each with a name in three languages', async () => {
  const view = read('renderer/js/settings-view.js');
  assert.match(view, /\['general', 'devices', 'updates', 'backup', 'about'\]/);
  const { TEXT, LANGS } = await import('../renderer/js/i18n.js');
  for (const l of LANGS) for (const k of ['general', 'devices', 'updates', 'backup', 'about']) assert.ok(TEXT[l][`tab.${k}`], `${l} tab.${k}`);
  assert.equal(TEXT.en['tab.about'], 'Help & About');
});

test('every channel the page asks for is handled by the main process, and every handler is reachable', () => {
  const preload = read('preload.cjs');
  const main = read('main.js');
  const invoked = new Set([...preload.matchAll(/ipcRenderer\.invoke\('([\w:-]+)'/g)].map((m) => m[1]));
  const sent = new Set([...preload.matchAll(/ipcRenderer\.send\('([\w:-]+)'/g)].map((m) => m[1]));
  const handled = new Set([...main.matchAll(/ipcMain\.handle\('([\w:-]+)'/g)].map((m) => m[1]));
  const heard = new Set([...main.matchAll(/ipcMain\.on\('([\w:-]+)'/g)].map((m) => m[1]));
  for (const c of invoked) assert.ok(handled.has(c), `no handler for ${c}`);
  for (const c of sent) assert.ok(heard.has(c), `nobody listens to ${c}`);
  for (const c of handled) assert.ok(invoked.has(c), `${c} is never asked for`);
  for (const c of ['backup:export', 'backup:import', 'update:check', 'update:download', 'update:install', 'whatsnew:get', 'whatsnew:seen']) assert.ok(handled.has(c), c);
});

test('the update check runs 15 s after the start and every 24 h, only if the switch is on; a download cut off by quitting is stopped', () => {
  const main = read('main.js');
  assert.match(main, /setTimeout\(\(\) => \{ if \(store\.get\(\)\.checkUpdates\) runUpdateCheck\(\); \}, 15_000\)/);
  assert.match(main, /setInterval\(\(\) => \{ if \(store\.get\(\)\.checkUpdates\) runUpdateCheck\(\); \}, 24 \* 3600_000\)/);
  assert.match(main, /before-quit', \(\) => \{ quitting = true; downloadAbort\?\.abort\(\)/);
  assert.match(main, /quitting = true;\s+\/\/ the app really quits/, '"Close and install" really quits: no hiding in the tray');
});

test('the install is refused to go on without asking while audio is routed, and the safety copy comes before the installer starts', () => {
  const main = read('main.js');
  assert.ok(main.indexOf("opts?.busy") < main.indexOf('makeSafetyCopy('), 'asks first');
  assert.ok(main.indexOf('makeSafetyCopy(') < main.indexOf('spawn(plan.file'), 'safety copy first');
  const app = read('renderer/js/app.js');
  assert.match(app, /getBusy: \(\) => Object\.keys\(state\.running\)\.length > 0/);
});

test('the page cannot read a download address: the public view of a check has none', () => {
  const main = read('main.js');
  const view = main.slice(main.indexOf('const publicInfo'), main.indexOf('function updateView'));
  assert.doesNotMatch(view, /\burl:|sumsUrl:|installer: info\.installer|\.\.\.info/);
  assert.match(view, /canInstall: !!\(info\.installer && info\.sumsUrl\)/, 'only a yes/no about the installer reaches the page');
});

test('the dialogs of the main process (backup, install) exist in the three languages', async () => {
  const { MAIN_TEXT } = await import('../src/i18n-main.js');
  const keys = Object.keys(MAIN_TEXT.en);
  for (const k of ['backup.exportTitle', 'backup.importTitle', 'backup.modeMessage', 'backup.modeDetail', 'backup.replace', 'backup.add', 'backup.cancel', 'update.busyMessage', 'update.busyDetail', 'update.installAnyway']) assert.ok(keys.includes(k), k);
  for (const l of ['it', 'es']) assert.deepEqual(Object.keys(MAIN_TEXT[l]).sort(), keys.slice().sort(), l);
});

test('the privacy line of Help & About names GitHub in the three languages', async () => {
  const { TEXT, LANGS } = await import('../renderer/js/i18n.js');
  for (const l of LANGS) assert.match(TEXT[l]['about.privacy'], /GitHub/, l);
});

test('the box about the tray: on by default, "Don\'t show again" turns it off, a switch in General brings it back, texts in three languages', async () => {
  const { normalize: sanitize } = await import('../src/settings.js');
  assert.equal(sanitize({}).trayNotice, true);
  assert.equal(sanitize({ trayNotice: false }).trayNotice, false);
  const main = read('main.js');
  assert.match(main, /checkboxLabel: tMain\(lang, 'tray\.noticeDontShow'\)/);
  assert.match(main, /store\.update\(\{ trayNotice: false \}\)/);
  assert.match(read('renderer/js/settings-view.js'), /check\('trayNotice', 'general\.trayNotice'\)/);
  const { TEXT, LANGS } = await import('../renderer/js/i18n.js');
  const { MAIN_TEXT } = await import('../src/i18n-main.js');
  for (const l of LANGS) { assert.ok(TEXT[l]['general.trayNotice'], `general.trayNotice ${l}`); assert.ok(MAIN_TEXT[l]['tray.noticeDontShow'], `tray.noticeDontShow ${l}`); }
});
