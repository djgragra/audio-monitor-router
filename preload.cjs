const { contextBridge, ipcRenderer } = require('electron');

// The only door between the page and the main process: explicit, named channels.
contextBridge.exposeInMainWorld('api', {
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (patch) => ipcRenderer.invoke('settings:update', patch),
    onChanged: (cb) => ipcRenderer.on('settings:changed', (_e, s) => cb(s)),
  },
  engine: {
    send: (cmd) => ipcRenderer.send('engine:send', cmd),
    onEvent: (cb) => ipcRenderer.on('engine:event', (_e, ev) => cb(ev)),
  },
  links: { open: (url) => ipcRenderer.invoke('links:open', url) },
  clipboard: { write: (text) => ipcRenderer.invoke('clipboard:write', text) },
  update: {
    check: () => ipcRenderer.invoke('update:check'),
    status: () => ipcRenderer.invoke('update:status'),
    page: () => ipcRenderer.invoke('update:page'),
    download: () => ipcRenderer.invoke('update:download'),
    cancel: () => ipcRenderer.invoke('update:cancel'),
    remind: () => ipcRenderer.invoke('update:remind'),
    skip: () => ipcRenderer.invoke('update:skip'),
    install: (opts) => ipcRenderer.invoke('update:install', opts),
    onAvailable: (cb) => ipcRenderer.on('update:available', (_e, v) => cb(v)),
    onProgress: (cb) => ipcRenderer.on('update:progress', (_e, p) => cb(p)),
  },
  whatsNew: { get: () => ipcRenderer.invoke('whatsnew:get'), seen: () => ipcRenderer.invoke('whatsnew:seen') },
  backup: { export: () => ipcRenderer.invoke('backup:export'), import: () => ipcRenderer.invoke('backup:import') },
  app: {
    info: () => ipcRenderer.invoke('app:info'),
    supportInfo: () => ipcRenderer.invoke('app:support-info'),
    openLogs: () => ipcRenderer.invoke('logs:open'),
  },
});
