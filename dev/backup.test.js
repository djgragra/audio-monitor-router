import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExport, prepareImport, missingSecrets, backupFileName, newDeviceEntries, BACKUP_APP, MAX_BACKUP_BYTES } from '../src/backup.js';
import { normalize, DEFAULTS } from '../src/settings.js';
import { createStore } from '../src/store.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// A made-up machine: nothing here is a real device.
const here = () => normalize({
  language: 'it', theme: 'light', latency: 'safe', trayNoticeShown: true, lastSeenVersion: '26.12.1',
  labels: { 'a/1': 'Main' }, hidden: ['a/2'], routes: { 's/o': 'a/1' }, volumes: { 's/o': 40 }, channels: { 's/o': { muteLeft: true, muteRight: false, mono: false } },
  updateState: { lastCheck: { at: 1, ok: true, error: '' }, skipVersion: '26.12.9', remindUntil: 99 },
});
const other = () => normalize({
  language: 'es', theme: 'dark', latency: 'low', showSignal: false,
  labels: { 'a/1': 'Other name', 'n/1': 'Dante 1-2' }, hidden: ['a/2', 'n/9'], routes: { 's/o': 'n/1', 'a/o': 'a/1' }, volumes: { 'a/o': 70 }, channels: { 'a/o': { muteLeft: false, muteRight: false, mono: true } },
});

test('the file: app, version, no secrets, the settings, and none of what stays on this computer', () => {
  const f = buildExport(here(), { now: Date.UTC(2026, 11, 22) });
  assert.equal(f.app, BACKUP_APP);
  assert.equal(f.version, 1);
  assert.equal(f.includesSecrets, false);
  assert.equal(f.exportedAt, '2026-12-22T00:00:00.000Z');
  assert.equal(f.settings.language, 'it');
  assert.deepEqual(f.settings.labels, { 'a/1': 'Main' });
  for (const k of ['lastSeenVersion', 'updateState', 'trayNoticeShown']) assert.ok(!(k in f.settings), `${k} is not in a backup`);
  assert.equal(backupFileName(Date.UTC(2026, 11, 22)), 'audio-monitor-router-backup-2026-12-22.json');
  assert.deepEqual(missingSecrets(), []);
});

test('replace: everything comes from the file, but this computer keeps its own update memory and notice flag', () => {
  const r = prepareImport(JSON.stringify(buildExport(other())), here());
  assert.equal(r.ok, true);
  assert.equal(r.mode, 'replace');
  assert.equal(r.settings.language, 'es');
  assert.deepEqual(r.settings.routes, { 's/o': 'n/1', 'a/o': 'a/1' });
  assert.equal(r.settings.lastSeenVersion, '26.12.1');
  assert.equal(r.settings.updateState.skipVersion, '26.12.9');
  assert.equal(r.settings.trayNoticeShown, true);
  assert.deepEqual(r.missing, []);
});

test('add only the missing: entries for devices this computer has no entry for; its own entries and settings stay', () => {
  const cur = here();
  const r = prepareImport(buildExport(other()), cur, { mode: 'add' });
  assert.equal(r.ok, true);
  assert.equal(r.settings.language, 'it');
  assert.equal(r.settings.latency, 'safe');
  assert.equal(r.settings.labels['a/1'], 'Main', 'this computer\'s own name wins');
  assert.equal(r.settings.labels['n/1'], 'Dante 1-2');
  assert.equal(r.settings.routes['s/o'], 'a/1');
  assert.equal(r.settings.routes['a/o'], 'a/1');
  assert.equal(r.settings.volumes['a/o'], 70);
  assert.equal(r.settings.volumes['s/o'], 40);
  assert.equal(r.settings.channels['a/o'].mono, true);
  assert.deepEqual(r.settings.hidden.sort(), ['a/2', 'n/9']);
  // routes 's/o' (already here), labels 'n/1', routes 'a/o', volumes 'a/o', channels 'a/o', hidden 'n/9': devices n/1, a/o, n/9
  assert.equal(r.added, 3);
  assert.deepEqual(newDeviceEntries(cur, other()).sort(), ['a/o', 'n/1', 'n/9']);
  assert.equal(r.settings.trayNoticeShown, true);
});

test('wrong app, broken, empty and huge files are refused; nothing is changed', () => {
  assert.equal(prepareImport(JSON.stringify({ ...buildExport(other()), app: 'file-renamer' }), here()).error, 'wrong-app');
  assert.equal(prepareImport('{not json', here()).error, 'invalid');
  assert.equal(prepareImport('[]', here()).error, 'invalid');
  assert.equal(prepareImport(JSON.stringify({ app: BACKUP_APP }), here()).error, 'invalid');
  assert.equal(prepareImport('x'.repeat(MAX_BACKUP_BYTES + 1), here()).error, 'too-big');
});

test('a hand-edited file is cleaned like saved settings; the runtime keys in a file are ignored', () => {
  const f = buildExport(other());
  f.settings.theme = 'neon';
  f.settings.volumes = { 'a/o': 500, 's/o': 20 };
  f.settings.lastSeenVersion = '99.0.0';
  f.settings.updateState = { skipVersion: '99.0.0', remindUntil: 1e15 };
  const r = prepareImport(f, here());
  assert.equal(r.settings.theme, DEFAULTS.theme);
  assert.deepEqual(r.settings.volumes, { 's/o': 20 });
  assert.equal(r.settings.lastSeenVersion, '26.12.1');
  assert.equal(r.settings.updateState.skipVersion, '26.12.9');
});

test('a file written by this backup survives a round trip through the store', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'amr-bk-'));
  const store = createStore(path.join(dir, 'settings.json'));
  assert.equal(store.hadFile(), false);
  store.update({ language: 'it' });
  const plan = prepareImport(buildExport(other()), store.get());
  store.replace(plan.settings);
  const again = createStore(path.join(dir, 'settings.json'));
  assert.equal(again.hadFile(), true);
  assert.equal(again.get().language, 'es');
  assert.deepEqual(again.get().labels, other().labels);
});

test('the update settings default as agreed and are cleaned', () => {
  assert.equal(DEFAULTS.checkUpdates, true);
  assert.equal(normalize({ checkUpdates: false }).checkUpdates, false);
  assert.equal(normalize({}).lastSeenVersion, '');
  assert.deepEqual(normalize({}).updateState, { lastCheck: null, skipVersion: '', remindUntil: 0 });
  assert.deepEqual(normalize({ updateState: { lastCheck: { at: 5, ok: 1, error: 'x'.repeat(500) }, skipVersion: 7, remindUntil: -3 } }).updateState, { lastCheck: { at: 5, ok: false, error: 'x'.repeat(200) }, skipVersion: '', remindUntil: 0 });
});
