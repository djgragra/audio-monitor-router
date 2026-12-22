// Texts the main process shows by itself (tray menu, notice). The interface texts are in renderer/js/i18n.js.
export const MAIN_TEXT = {
  en: { 'tray.open': 'Open Audio Monitor Router', 'tray.quit': 'Quit', 'tray.tooltip': 'Audio Monitor Router',
    'tray.noticeTitle': 'Audio Monitor Router is still running in the system tray.', 'tray.noticeBody': 'The icon is in the notification area (bottom right on Windows, top right on a Mac).\n\n• Click the icon → open the window again\n• Right-click the icon → Quit → close it completely\n\nIt keeps routing audio while the window is closed.', 'tray.noticeDontShow': 'Don\'t show this message again',
    'backup.exportTitle': 'Export configuration', 'backup.importTitle': 'Import configuration', 'backup.modeMessage': 'How should the file be imported?',
    'backup.modeDetail': 'Replace everything: all the settings of this computer become the ones in the file.\n\nAdd only the missing: the names, hidden devices, routes, volumes and channel buttons of devices this computer has no entry for are added; everything else stays as it is.',
    'backup.replace': 'Replace everything', 'backup.add': 'Add only the missing', 'backup.cancel': 'Cancel',
    'update.busyMessage': 'Audio is being routed.', 'update.busyDetail': 'If you install the update now, the app closes and the routing stops until the app is open again.', 'update.installAnyway': 'Close and install' },
  it: { 'tray.open': 'Apri Audio Monitor Router', 'tray.quit': 'Esci', 'tray.tooltip': 'Audio Monitor Router',
    'tray.noticeTitle': 'Audio Monitor Router è ancora in esecuzione nella system tray.', 'tray.noticeBody': 'L\'icona è nell\'area di notifica (in basso a destra su Windows, in alto a destra su Mac).\n\n• Clic sull\'icona → riapri la finestra\n• Clic destro sull\'icona → Esci → chiudi del tutto\n\nContinua a instradare l\'audio anche a finestra chiusa.', 'tray.noticeDontShow': 'Non mostrare più questo messaggio',
    'backup.exportTitle': 'Esporta la configurazione', 'backup.importTitle': 'Importa la configurazione', 'backup.modeMessage': 'Come importare il file?',
    'backup.modeDetail': 'Sostituisci tutto: tutte le impostazioni di questo computer diventano quelle del file.\n\nAggiungi solo i mancanti: si aggiungono nomi, dispositivi nascosti, instradamenti, volumi e pulsanti dei canali dei dispositivi per cui questo computer non ha niente; il resto resta com\'è.',
    'backup.replace': 'Sostituisci tutto', 'backup.add': 'Aggiungi solo i mancanti', 'backup.cancel': 'Annulla',
    'update.busyMessage': 'Sta passando dell\'audio.', 'update.busyDetail': 'Se installi l\'aggiornamento adesso, l\'app si chiude e l\'instradamento si ferma finché non la riapri.', 'update.installAnyway': 'Chiudi e installa' },
  es: { 'tray.open': 'Abrir Audio Monitor Router', 'tray.quit': 'Salir', 'tray.tooltip': 'Audio Monitor Router',
    'tray.noticeTitle': 'Audio Monitor Router sigue en ejecución en la bandeja del sistema.', 'tray.noticeBody': 'El icono está en el área de notificación (abajo a la derecha en Windows, arriba a la derecha en Mac).\n\n• Clic en el icono → abre la ventana de nuevo\n• Clic derecho en el icono → Salir → cerrar del todo\n\nSigue enrutando el audio con la ventana cerrada.', 'tray.noticeDontShow': 'No volver a mostrar este mensaje',
    'backup.exportTitle': 'Exportar la configuración', 'backup.importTitle': 'Importar la configuración', 'backup.modeMessage': '¿Cómo importar el archivo?',
    'backup.modeDetail': 'Reemplazar todo: todos los ajustes de este equipo pasan a ser los del archivo.\n\nAñadir solo lo que falta: se añaden nombres, dispositivos ocultos, rutas, volúmenes y botones de canal de los dispositivos de los que este equipo no tiene nada; lo demás se queda como está.',
    'backup.replace': 'Reemplazar todo', 'backup.add': 'Añadir solo lo que falta', 'backup.cancel': 'Cancelar',
    'update.busyMessage': 'Se está enrutando audio.', 'update.busyDetail': 'Si instalas la actualización ahora, la app se cierra y el enrutamiento se detiene hasta que la abras de nuevo.', 'update.installAnyway': 'Cerrar e instalar' },
};

export const tMain = (lang, key) => (MAIN_TEXT[lang] && MAIN_TEXT[lang][key]) || MAIN_TEXT.en[key] || key;
