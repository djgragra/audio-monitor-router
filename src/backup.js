// garage-common: backup 1
// Configuration backup (apps/COMMON-FEATURES.md, section 3): build the file, read it back, say what must be typed again.
// Electron-free and file-free (the main process asks for the file and applies the plan), so it can be tested.
// Audio Monitor Router keeps no passwords or tokens, so the "include passwords" box does not exist and nothing has to be
// typed again; the file is still written with includesSecrets: false.
// This app has no list of items: what the user built are the settings keyed by device (custom names, hidden devices,
// routes, volumes, channel buttons). "Add only the missing items" therefore adds the entries for devices this PC has
// no entry for yet, and leaves every setting as it is.
import { normalize } from './settings.js';

export const BACKUP_APP = 'audio-monitor-router';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 2_000_000;
// kept on this PC, never part of the file: the update memory, what the user has already been told
const RUNTIME_KEYS = ['lastSeenVersion', 'updateState', 'trayNoticeShown'];
// settings keyed by the id of a device: the "items" of this app
const BY_DEVICE = ['labels', 'routes', 'volumes', 'channels'];

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const dateStamp = (ms) => new Date(ms).toISOString().slice(0, 10);

export const backupFileName = (now = Date.now()) => `${BACKUP_APP}-backup-${dateStamp(now)}.json`;

// settings: the settings in use. Returns the object to write as JSON.
export function buildExport(settings, { now = Date.now() } = {}) {
  const s = structuredClone(settings);
  for (const k of RUNTIME_KEYS) delete s[k];
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date(now).toISOString(), includesSecrets: false, settings: s };
}

// Nothing in this app is a secret: the list of what to type again is always empty.
export const missingSecrets = () => [];

// The devices the file knows that this PC has no entry for (what "add only the missing items" would add).
export function newDeviceEntries(current, incoming) {
  const ids = new Set();
  for (const k of BY_DEVICE) for (const id of Object.keys(incoming[k])) if (!(id in current[k])) ids.add(id);
  for (const id of incoming.hidden) if (!current.hidden.includes(id)) ids.add(id);
  return [...ids];
}

// raw: the text or the parsed object of the file. current: the settings now in use.
// mode: 'replace' (all the settings from the file) | 'add' (only the device entries this PC does not have).
// Returns { ok, settings, missing, added, mode } or { ok:false, error }.
export function prepareImport(raw, current, { mode = 'replace' } = {}) {
  let file = raw;
  if (typeof raw === 'string') {
    if (raw.length > MAX_BACKUP_BYTES) return { ok: false, error: 'too-big' };
    try {
      file = JSON.parse(raw);
    } catch {
      return { ok: false, error: 'invalid' };
    }
  }
  if (!isObj(file) || !isObj(file.settings)) return { ok: false, error: 'invalid' };
  if (file.app !== BACKUP_APP) return { ok: false, error: 'wrong-app' };

  const fromFile = structuredClone(file.settings);
  for (const k of RUNTIME_KEYS) delete fromFile[k];
  const incoming = normalize(fromFile);
  const keep = Object.fromEntries(RUNTIME_KEYS.map((k) => [k, current[k]]));

  if (mode === 'add') {
    const added = newDeviceEntries(current, incoming);
    const next = structuredClone(current);
    for (const k of BY_DEVICE) next[k] = { ...incoming[k], ...current[k] };      // this PC's own entry always wins
    next.hidden = [...new Set([...current.hidden, ...incoming.hidden])];
    return { ok: true, settings: { ...normalize(next), ...keep }, missing: [], added: added.length, mode };
  }
  return { ok: true, settings: { ...incoming, ...keep }, missing: [], added: null, mode };
}
