# Gridline

Gridline is a local-first amateur-radio logbook and offline CW-practice tool built with React, TypeScript, and IndexedDB.

A practical station workspace for logging contacts, inspecting Maidenhead-grid activity, exchanging ADIF logs and creating bounded Cabrillo exports. Data stays in the browser; no account is required.

## What works now

- Working Q/callsign focus, Ctrl/Command+Enter submit, Escape duplicate/edit cancellation, and visible keyboard hints
- Automated axe semantic/ARIA checks over the logbook, statistics, interchange, grid-map and CW-practice views. The jsdom scan excludes painted color-contrast checks; this is not a full WCAG audit
- Field-level callsign/grid/timestamp/frequency errors and explicit confirmation for possible duplicate QSOs. Callsign checking is a basic offline format check, not a registry lookup
- Keyboard-accessible QSO entry with callsign, frequency, native UTC date/time input, mode, signal reports, and optional Maidenhead grid. Entered UTC values do not depend on the device timezone; editing retains timestamp milliseconds
- Offline CW/Morse text-to-tone practice with PARIS timing, a visible pattern preview, and joined `<AR>`, `<AS>`, `<BT>`, `<KA>`, `<KN>` and `<SK>` prosigns
- Explicit browser-audio play/restart/stop at 5–50 WPM and 300–1,200 Hz pitch, progress, cancellation on text edits or navigation, and no autoplay
- Local contact table, summary counters, editing and confirmed deletion. A `Now` button fills the UTC timestamp, and the clock owns its timer without re-rendering the logbook every second
- The empty log offers a direct CW-practice route without inserting a demo contact. Storage write failures keep the entry UI available and recommend downloading a JSON backup
- Reload persistence in `localStorage` mirrored to IndexedDB with duplicate-safe migration
- Band/mode statistics, unique station totals, four-character worked-grid aggregation, and one-click inspection of matching contacts
- Native `.adi` / `.adif` selection (up to 2 MiB), local UTF-8 reading, and clear extension/size/read errors without uploading the selected file
- ADIF 3.1.8 ADI serialization/parsing for multiple QSOs, including preservation of unfamiliar fields and declared types, with duplicate filtering against both the existing log and the pasted import batch
- Versioned Gridline JSON backups that preserve QSO record IDs, UTC milliseconds and ADIF extension data, plus validated merge preview and non-destructive restoration
- Four- and six-character Maidenhead validation, grid-centre coordinates, great-circle distance, and initial bearing
- Compact mobile navigation, responsive statistics, unit and React integration tests, strict TypeScript checking, and a production build

The UI includes a live ADIF import/export workbench and an offline SVG contacts map. The **Cabrillo** tab provides a station-profiled Cabrillo 3.0 exporter with persisted station fields, normalized callsigns/grids, mode abbreviations (SSB → PH, RTTY → RY, FT4/FT8/JS8 → DG, PSK31 → PK), and `.cbr` downloads.

The **Backup / Restore** tab saves contact records, not station or application preferences. Its versioned JSON format is Gridline-specific, not a replacement for ADIF/Cabrillo interchange. Restore skips existing IDs and matching QSOs rather than overwriting the current log; duplicate records within a backup are also skipped. Files are read locally at up to 2 MiB, with every record validated before preview. Invalid calendar dates are rejected rather than silently shifted to another day; valid leap-day values and UTC milliseconds survive restoration.

Cabrillo support is an intentionally bounded **generic RST + grid / checklog** profile. It neither calculates claimed scores nor invents contest-specific exchanges. Configurable home-grid routes use grid-square centres rather than exact addresses. The production service worker installs all generated JavaScript and CSS into Cache Storage on first load; the offline fallback does not depend on a previously warmed HTTP cache. Only successful root/index HTML navigations can replace that application shell, so visiting the project SVG cannot turn it into an SVG document.

## Current verification

- 119 automated tests, including a worker regression that fails on the unpatched SVG-to-shell behavior.
- Strict TypeScript checking and a production build.
- Real Chromium installation of the generated shell, an actual SVG navigation, HTTP-cache clearing, network-offline reload, and a complete `Logbook` view with the generated JavaScript loaded.


CW practice accepts bounded plain ASCII text and standard supported prosigns. Reported duration includes the closing seven-unit word pause. Its locally generated sine-wave audio is for speaker output, not captured radio audio or a transmission, and uses no microphone or rig control. Invalid text and unavailable browser audio are reported rather than represented as successful playback. Practice text is not saved.

![Gridline logbook with native UTC editing and a demo contact](docs/images/016-logbook-polish.png)

## Further development

- Additional form-level validation and keyboard/browser accessibility checks
- More complete Cabrillo exchange support, explicitly labelled by profile
- Additional interchange format and duplicate-import tests

## Develop

Requires Node.js 22.12 or newer. Static assets and the service worker use repository-subpath-safe paths so the same production build works locally or on GitHub Pages.

## Public demo

The production build deploys to **https://haydencoder.github.io/gridline/** through the GitHub Pages workflow after a green test/build run.

```sh
npm install
npm run dev
```

Run checks:

```sh
npm test
npm run typecheck
npm run build
```

## License

MIT
