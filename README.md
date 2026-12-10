# Gridline

Gridline is a local-first amateur-radio logbook built with React, TypeScript, and IndexedDB.

The goal is a fast, reliable station workspace for logging contacts, inspecting Maidenhead-grid activity, and exchanging standards-compliant ADIF and Cabrillo files. Data stays in the browser; no account is required.

## Current vertical slice

- Working Q/callsign focus, Ctrl/Command+Enter submit, Escape duplicate/edit cancellation, and visible keyboard hints
- Automated axe semantic/ARIA checks over the logbook, statistics, interchange, and grid-map views. The jsdom scan excludes painted color-contrast checks; this is not a full WCAG audit
- Field-level callsign/grid/timestamp/frequency errors and explicit confirmation for possible duplicate QSOs. Callsign checking is a basic offline format check, not a registry lookup
- Keyboard-accessible QSO entry with callsign, frequency, UTC timestamp, mode, signal reports, and optional Maidenhead grid
- Local contact table, live UTC clock, summary counters, editable/deletable records, and reload persistence in `localStorage` mirrored to IndexedDB with duplicate-safe migration
- Band/mode statistics, unique station totals, four-character worked-grid aggregation, and one-click inspection of matching contacts
- Native `.adi` / `.adif` selection (up to 2 MiB), local UTF-8 reading, and clear extension/size/read errors without uploading the selected file
- ADIF 3.1.8 ADI serialization/parsing for multiple QSOs, including preservation of unfamiliar fields and declared types, with duplicate filtering against both the existing log and the pasted import batch
- Versioned Gridline JSON backups that preserve QSO record IDs, UTC milliseconds and ADIF extension data, plus validated merge preview and non-destructive restoration
- Four- and six-character Maidenhead validation, grid-centre coordinates, great-circle distance, and initial bearing
- Compact mobile navigation, responsive statistics, unit and React integration tests, strict TypeScript checking, and a production build

The UI includes a live ADIF import/export workbench and an offline SVG contacts map. The **Cabrillo** tab provides a station-profiled Cabrillo 3.0 exporter with persisted station fields, normalized callsigns/grids, mode abbreviations (SSB → PH, RTTY → RY, FT4/FT8/JS8 → DG, PSK31 → PK), and `.cbr` downloads.

The **Backup / Restore** tab saves contact records, not station or application preferences. Its versioned JSON format is Gridline-specific, not a replacement for ADIF/Cabrillo interchange. Restore skips existing IDs and matching QSOs rather than overwriting the current log; duplicate records within a backup are also skipped. Files are read locally at up to 2 MiB, with every record validated before preview.

Cabrillo support is an intentionally bounded **generic RST + grid / checklog** profile. It neither calculates claimed scores nor invents contest-specific exchanges. Configurable home-grid routes and the production service worker work without network access after first load.

![Gridline's first tested QSO entry](docs/images/001-first-logger.png)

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
