# Changelog

## 26.12.3 — 2026-12-22

- New: the box that says the app keeps running in the tray has a **Don't show this message again** tick, and it now appears at every close until it is ticked (before, it appeared only once). **Settings → General** has a switch that brings it back.
- Dependency updates: electron-builder 26.18.0.

## 26.12.2 (Windows)

- New: **Settings → Updates**. The app looks for a newer version on GitHub 15 seconds after it starts and then every 24 hours (you can switch this off). When there is one, a banner shows the news with **Download and install**, **Remind me later**, **Skip this version** and **Release notes**. The download shows a progress bar and can be cancelled; the installer is checked against its SHA-256 before it can run, and a file that does not match is deleted. **Close and install** first makes a safety copy of your settings, and asks you before closing while audio is being routed. After an update, a **What's new** window shows the news of the new version once. Nothing is downloaded or installed without a click.
- New: **Settings → Backup**. **Export** and **Import** the configuration (custom names, hidden devices, order, routes, volumes, channel buttons and settings) in one JSON file, to move it to another computer. Importing asks whether to replace everything or to add only the entries of devices this computer has no entry for. The file holds no passwords or tokens: the app has none.
- The settings now have the same tabs, in the same order, as the other OnAir Garage apps: General, Devices, Updates, Backup, Help & About. *Help & About* has a **Check for updates** button.
- The privacy line now says that the only address the app contacts by itself is GitHub, to look for a newer version.

## 26.12.1 (Windows)

- Closing the window with the X now shows a message (once) saying that the app is still running in the system tray, how to open it again and how to quit it, as in the other OnAir Garage apps. Before it was a system notice that Windows often hides.

## 26.10.2 (Windows)

- New: the user manual, in English, Italian and Spanish, as three PDFs attached to the release (`Audio-Monitor-Router-Manual-<EN|IT|ES>-<version>.pdf`); the sources are in `docs/manual/`.
- Fixed: the text at the top of *Settings → Devices* said the matrix updates by itself when a device is plugged in; while something is playing it appears after *Refresh devices*.

## 26.10.1 (first public version, Windows)

- First public version, same engine and interface as 0.2.4: a routing matrix for the audio devices of the computer (any input on any output, one source per output, several outputs at once), stereo pairs, mono and multi-channel devices split in pairs, volume and level for each output, signal speakers on sources and outputs, left/right mute and MONO, loop warning, three latency settings, your own names, order and hide list, notification area icon, English / Italiano / Español, dark and light theme.
- New icon and screenshots.

## 0.2.4 (beta, Windows)

- Fixed: the output speakers lit at first and then stopped after about 40 seconds. The meter process crashed (access violation) because of two mistakes in the code that handles Windows' COM objects: it released one reference too many, and it threw away and rebuilt all 32 meters every few seconds. Now the meters get a proper reference, they are rebuilt only when a device is really plugged in or removed, they are never released while the program runs, and the process ends without the clean-up that used to fail.

Thanks to Graziano for the log with the 32 endpoints and the exact crash time.

## 0.2.3 (beta, Windows)

- Fixed: the process that reads the Windows level meters could not start ("WinError 50: the request is not supported"), so the output speakers stayed off. It now gets its own error channel instead of inheriting the one made by Electron, which Windows could not duplicate.

Thanks to Graziano for sending the log that showed it.

## 0.2.2 (beta, Windows)

- Fixed: the audio engine stopped over and over with "COM method call without VTable". The code that reads Windows' level meters for the output speakers now runs in a **separate small process**: if anything goes wrong there, only the output speakers stop (after three failures it switches them off and says why in the log); the audio engine and the routes are not affected.
- The log now says once how many outputs have a level meter ("endpoint meters: N of M endpoints have a meter") and the first problem, if any. The build prints the same for the build machine.

## 0.2.1 (beta, Windows)

- The speaker also lights on the **outputs** when Windows plays something on them (a browser on the audio interface, for example). It reads the same level meter Windows shows in its sound settings, so it needs no extra stream. If Windows does not give a meter for an output, that output simply shows no speaker.
- **L and R** are lit while that channel is heard (both lit = stereo); press one to leave it out. The third button is now **MONO** (left and right summed), because "M" reads as mute to audio people.
- Every source and output name has room for two lines and the rows have the same height; a longer name is cut and complete in its tooltip. The original name of a source shows under its label only when the label is short.
- Buttons that are off now say LISTEN in a soft blue, so the matrix is not empty; the one that is on is larger.
- The first column is wider.
- The build checks that the packaged engine contains what it needs (`--selftest`).

Thanks to Graziano for the second round of tests.

## 0.2.0 (beta, Windows)

- A speaker next to every source lights up when that source has audio (like the signal column of Dante Controller). It watches every visible source at once with one extra input each; Settings → General can switch it off.
- Mute left, mute right and mono (left and right summed) for every output, under the volume.
- Warning for possible loops: sending an input to an output of the same card, or closing a circle between cards (for example through a virtual cable), needs a second click to confirm.
- Latency setting: Minimum (30 ms buffer), Normal (60 ms), Safe (120 ms). Applies at once, restarting the running routes.
- Notification area icon with Open and Quit. Closing the window keeps the listening running there (with a one-time notice); a setting turns this off. Start when signing in to the computer is available and **off** by default; it starts hidden.
- The window remembers its size and position.

## 0.1.1 (beta, Windows)

- Fixed: the sound stopped after about a second. The engine looked at the devices again every 2 seconds, and with PortAudio that closes every open stream. It now never does this while something is playing; a device that disappears is noticed because its stream stops, and the other routes are started again.
- Headers stay in place when the matrix scrolls: output names on top, cards and ports on the left, volume and level at the bottom.
- Ports are in numeric order (1-2, 3-4 … 13-14), and Settings → Devices lets you move cards and ports up or down and show or hide each one, or a whole card.
- Network transmit outputs (the "Transmit" pairs of Dante Virtual Soundcard) are hidden by default: they only send audio to the network. A setting shows them.
- The system default output is marked with a dot.
- The engine writes to the log when the buffer between two devices runs dry or overflows, to help find glitches.

Thanks to Graziano for testing the first beta.

## 0.1.0 (beta, Windows)

- New structure: Electron interface plus a separate audio engine (`engine/`), talking through a documented protocol (`docs/PROTOCOL.md`).
- The engine lists the audio endpoints the system reports, splits them in stereo pairs (or mono ports), and notices when a device is plugged or unplugged. Nothing is hard-coded: no device name, brand or filter comes with the app.
- Mono sources are heard on both sides; a mono destination receives the sum of left and right.
- First interface: matrix with one source per output, volume and level meter per output, custom names (double click), hide, English / Italiano / Español, dark / light / system theme, Help & About with support info, logs and the tip card.
- Drift buffer between the two clocks kept from the prototype, now with underrun and overrun counters and tests in both directions (+300 and -300 ppm, simulated).
