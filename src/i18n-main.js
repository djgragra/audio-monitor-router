// Texts the main process shows by itself (tray menu, notice). The interface texts are in renderer/js/i18n.js.
export const MAIN_TEXT = {
  en: { 'tray.open': 'Open Audio Monitor Router', 'tray.quit': 'Quit', 'tray.tooltip': 'Audio Monitor Router',
    'tray.noticeTitle': 'Audio Monitor Router is still running in the system tray.', 'tray.noticeBody': 'The icon is in the notification area (bottom right on Windows, top right on a Mac).\n\n• Click the icon → open the window again\n• Right-click the icon → Quit → close it completely\n\nIt keeps routing audio while the window is closed. This message is shown only once.' },
  it: { 'tray.open': 'Apri Audio Monitor Router', 'tray.quit': 'Esci', 'tray.tooltip': 'Audio Monitor Router',
    'tray.noticeTitle': 'Audio Monitor Router è ancora in esecuzione nella system tray.', 'tray.noticeBody': 'L\'icona è nell\'area di notifica (in basso a destra su Windows, in alto a destra su Mac).\n\n• Clic sull\'icona → riapri la finestra\n• Clic destro sull\'icona → Esci → chiudi del tutto\n\nContinua a instradare l\'audio anche a finestra chiusa. Questo messaggio compare una sola volta.' },
  es: { 'tray.open': 'Abrir Audio Monitor Router', 'tray.quit': 'Salir', 'tray.tooltip': 'Audio Monitor Router',
    'tray.noticeTitle': 'Audio Monitor Router sigue en ejecución en la bandeja del sistema.', 'tray.noticeBody': 'El icono está en el área de notificación (abajo a la derecha en Windows, arriba a la derecha en Mac).\n\n• Clic en el icono → abre la ventana de nuevo\n• Clic derecho en el icono → Salir → cerrar del todo\n\nSigue enrutando el audio con la ventana cerrada. Este mensaje se muestra solo una vez.' },
};

export const tMain = (lang, key) => (MAIN_TEXT[lang] && MAIN_TEXT[lang][key]) || MAIN_TEXT.en[key] || key;
