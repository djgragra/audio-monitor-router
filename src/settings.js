// User settings. Everything here is the user's choice: nothing comes from a default machine.
export const DEFAULTS = Object.freeze({
  version: 1,
  language: 'en',      // the app always opens in English until the user chooses
  theme: 'dark',
  labels: {},          // port id -> custom name
  hidden: [],          // port ids the user does not want to see
  routes: {},          // destination port id -> source port id
  volumes: {},         // destination port id -> 0..100
  latency: 'normal',   // buffer between two sound cards: 'low' 30 ms, 'normal' 60 ms, 'safe' 120 ms
  channels: {},        // destination port id -> { muteLeft, muteRight, mono }
  showSignal: true,    // light a speaker next to the sources that have audio
  startAtLogin: false, // start hidden when the user signs in
  closeToTray: true,   // closing the window keeps the app running in the notification area
  trayNotice: true,    // the box shown when the window goes into the tray; its tick "Don't show again" turns this off (kept on this PC, not in a backup)
  checkUpdates: true,  // look for a newer version on GitHub (15 s after start, then every 24 h); nothing is installed without a click
  lastSeenVersion: '', // the version whose "What's new" the user has already seen (kept on this PC, not in a backup)
  updateState: { lastCheck: null, skipVersion: '', remindUntil: 0 }, // what the user decided about a version (not in a backup)
  showNetworkTransmit: false, // show the outputs that only send audio to the network (Dante transmit pairs)
  order: { sources: { groups: [], ports: [] }, destinations: { groups: [], ports: [] } }, // the user's order
});

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

const strings = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string'))] : []);
const order = (o) => ({ groups: strings(o?.groups), ports: strings(o?.ports) });

const updateState = (u) => {
  const o = isObj(u) ? u : {};
  const c = isObj(o.lastCheck) && Number.isFinite(o.lastCheck.at) ? { at: o.lastCheck.at, ok: o.lastCheck.ok === true, error: typeof o.lastCheck.error === 'string' ? o.lastCheck.error.slice(0, 200) : '' } : null;
  return { lastCheck: c, skipVersion: typeof o.skipVersion === 'string' ? o.skipVersion.slice(0, 40) : '', remindUntil: Number.isFinite(o.remindUntil) && o.remindUntil > 0 ? o.remindUntil : 0 };
};

/** Accepts anything read from disk or from a backup and returns valid settings. */
export function normalize(raw) {
  const s = isObj(raw) ? raw : {};
  const pick = (o, test) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([k, v]) => test(k, v)));
  return {
    version: 1,
    language: ['en', 'it', 'es'].includes(s.language) ? s.language : DEFAULTS.language,
    theme: ['dark', 'light', 'system'].includes(s.theme) ? s.theme : DEFAULTS.theme,
    labels: pick(s.labels, (k, v) => typeof v === 'string' && v.trim() !== ''),
    hidden: Array.isArray(s.hidden) ? [...new Set(s.hidden.filter((x) => typeof x === 'string'))] : [],
    routes: pick(s.routes, (k, v) => typeof v === 'string'),
    volumes: pick(s.volumes, (k, v) => Number.isFinite(v) && v >= 0 && v <= 100),
    latency: ['low', 'normal', 'safe'].includes(s.latency) ? s.latency : DEFAULTS.latency,
    channels: Object.fromEntries(Object.entries(isObj(s.channels) ? s.channels : {}).filter(([, v]) => isObj(v)).map(([k, v]) => [k, { muteLeft: v.muteLeft === true, muteRight: v.muteRight === true, mono: v.mono === true }])),
    showSignal: s.showSignal !== false,
    startAtLogin: s.startAtLogin === true,
    closeToTray: s.closeToTray !== false,
    trayNotice: s.trayNotice !== false,
    checkUpdates: s.checkUpdates !== false,
    lastSeenVersion: typeof s.lastSeenVersion === 'string' ? s.lastSeenVersion.slice(0, 40) : '',
    updateState: updateState(s.updateState),
    showNetworkTransmit: s.showNetworkTransmit === true,
    order: { sources: order(s.order?.sources), destinations: order(s.order?.destinations) },
  };
}
