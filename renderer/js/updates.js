// Guided update (apps/COMMON-FEATURES.md, section 4): the banner at the top, the Updates tab and the "What's new" window
// show the same states: available, downloading, ready (verified), failed. Nothing is downloaded or installed without a click.
const MB = 1024 * 1024;

export function createUpdates({ api, t, h, getLang, getBusy }) {
  let view = null;            // what the main process knows: { info, banner, lastCheck, downloading, downloaded }
  let phase = 'idle';         // idle | downloading | ready | error
  let progress = { received: 0, total: 0 };
  let error = '';
  let hint = '';
  let checking = false;
  let checkNote = '';
  let panel = null;           // the element of the Updates tab while it is open
  const banner = () => document.getElementById('updateBanner');

  const info = () => view?.info;
  const available = () => !!(info()?.ok && info().available);
  const readyNow = () => phase === 'ready' || (!!view?.downloaded && available());

  function errorText(code) {
    if (code === 'checksum-mismatch') return t('update.err.checksum');
    if (code === 'stalled') return t('update.err.stalled');
    if (code === 'no-installer' || code === 'no-update') return t('update.err.gone');
    return t('update.err.generic', { error: String(code || '').slice(0, 160) });
  }

  async function startDownload() {
    phase = 'downloading'; progress = { received: 0, total: 0 }; error = ''; hint = '';
    redraw();
    const res = await api.update.download();
    if (res.ok) phase = 'ready';
    else if (res.error === 'cancelled') phase = 'idle';
    else { phase = 'error'; error = errorText(res.error); }
    redraw();
  }

  async function install() {
    const res = await api.update.install({ busy: getBusy() });
    if (res.ok) { hint = res.hint === 'mac' ? t('update.hint.mac') : res.hint === 'linux' ? t('update.hint.linux') : ''; }
    else if (res.error !== 'busy') { phase = 'error'; error = res.error === 'safety-copy' ? t('update.err.safety') : errorText(res.error); }
    redraw();
  }

  const act = (fn) => async () => { view = await fn(); redraw(); };
  const notes = async () => api.links.open(await api.update.page());

  function stateBlock(inBanner) {
    if (phase === 'downloading') {
      const pct = progress.total ? Math.min(100, Math.round((progress.received / progress.total) * 100)) : 0;
      const bar = h('progress', { max: '100', value: String(pct), 'aria-label': t('update.downloading') });
      const text = progress.total ? t('update.progress', { percent: pct, got: (progress.received / MB).toFixed(1), total: (progress.total / MB).toFixed(1) }) : t('update.downloading');
      return h('div', { class: 'upd' }, h('p', { role: 'status' }, text), bar, h('div', { class: 'row-actions' }, h('button', { class: 'btn', type: 'button', onclick: () => api.update.cancel() }, t('update.cancel'))));
    }
    if (phase === 'error') {
      return h('div', { class: 'upd' }, h('p', { class: 'err-text', role: 'alert' }, error),
        h('div', { class: 'row-actions' }, available() ? h('button', { class: 'btn', type: 'button', onclick: startDownload }, t('update.retry')) : null, h('button', { class: 'btn', type: 'button', onclick: notes }, t('update.notes'))));
    }
    if (!available()) return null;
    const i = info();
    if (readyNow()) {
      return h('div', { class: 'upd' }, h('p', { role: 'status' }, t('update.ready', { latest: i.latest })),
        hint ? h('p', { class: 'dim' }, hint) : null,
        h('div', { class: 'row-actions' }, h('button', { class: 'btn primary', type: 'button', onclick: install }, t('update.install'))));
    }
    return h('div', { class: 'upd' }, h('p', {}, h('strong', {}, t('update.available', { latest: i.latest, current: i.current }))),
      i.notes ? h('pre', { class: 'notes' }, i.notes) : null,
      i.canInstall ? null : h('p', { class: 'dim' }, t('update.noInstaller')),
      h('div', { class: 'row-actions' },
        i.canInstall ? h('button', { class: 'btn primary', type: 'button', onclick: startDownload }, t('update.download')) : null,
        inBanner ? h('button', { class: 'btn', type: 'button', onclick: act(() => api.update.remind()) }, t('update.later')) : null,
        inBanner ? h('button', { class: 'btn', type: 'button', onclick: act(() => api.update.skip()) }, t('update.skip')) : null,
        h('button', { class: 'btn', type: 'button', onclick: notes }, t('update.notes'))));
  }

  function drawBanner() {
    const el = banner();
    if (!el) return;
    const show = phase !== 'idle' || (available() && view.banner === 'show') || readyNow();
    const block = show ? stateBlock(true) : null;
    el.hidden = !block;
    el.replaceChildren(...(block ? [block] : []));
  }

  function drawPanel() {
    if (!panel) return;
    const i = info();
    const last = view?.lastCheck;
    const lastText = last ? `${new Date(last.at).toLocaleString(getLang())} — ${last.ok ? t('update.ok') : t('update.failedCheck', { error: last.error || '' })}` : t('update.never');
    const status = checking ? t('update.checking') : checkNote || (i?.ok && !i.available && !i.noRelease ? t('update.upToDate', { current: i.current }) : '');
    panel.replaceChildren(
      h('dl', { class: 'kv' }, h('dt', {}, t('update.lastCheck')), h('dd', {}, lastText)),
      h('div', { class: 'row-actions' }, h('button', { class: 'btn', type: 'button', disabled: checking || phase === 'downloading', onclick: check }, t('update.checkNow')), h('span', { class: 'dim', role: 'status' }, status)),
      stateBlock(false),
      h('p', { class: 'dim' }, t('update.privacy')));
  }

  function redraw() { drawBanner(); drawPanel(); }

  async function check() {
    checking = true; checkNote = ''; redraw();
    view = await api.update.check();
    checking = false;
    if (!view.info?.ok) checkNote = t('update.failedCheck', { error: view.info?.error || view.lastCheck?.error || '' });
    redraw();
  }

  return {
    async init() {
      view = await api.update.status();
      api.update.onAvailable((v) => { view = v; redraw(); });
      api.update.onProgress((p) => {
        progress = p;
        if (phase === 'downloading') redraw();
      });
      redraw();
    },
    /** The content of Settings → Updates (a list of elements); `onToggle` saves the "check for updates" switch. */
    renderPanel(settings, onToggle) {
      panel = h('div', {});
      const sw = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: settings.checkUpdates, onchange: (e) => onToggle(e.target.checked) }), h('span', {}, t('update.switch')));
      api.update.status().then((v) => { view = v; drawPanel(); });
      drawPanel();
      return [sw, panel];
    },
    leavePanel() { panel = null; },
    check,
    redraw,
    async showWhatsNew(root) {
      const w = await api.whatsNew.get();
      if (!w || !w.bullets.length) { if (w) api.whatsNew.seen(); return; }
      const close = () => { root.hidden = true; api.whatsNew.seen(); };
      const plain = (s) => s.replace(/\*\*|`/g, '');
      root.replaceChildren(h('div', { class: 'panel' }, h('h2', { id: 'whatsnewTitle' }, t('whatsnew.title', { version: w.version })), w.date ? h('p', { class: 'dim' }, w.date) : null,
        h('ul', { class: 'bullets' }, w.bullets.map((b) => h('li', {}, plain(b)))),
        h('div', { class: 'row-actions' }, h('button', { class: 'btn primary', type: 'button', id: 'whatsnewOk', onclick: close }, t('whatsnew.ok')))));
      root.hidden = false;
      root.querySelector('#whatsnewOk').focus();
      root.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); }, { once: true });
    },
  };
}
