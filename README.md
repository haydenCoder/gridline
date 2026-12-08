# Gridline

Gridline is a local-first amateur-radio logbook built with React, TypeScript, and IndexedDB.

The goal is a fast, reliable station workspace for logging contacts, inspecting Maidenhead-grid activity, and exchanging standards-compliant ADIF and Cabrillo files. Data stays in the browser; no account is required.

## Current vertical slice

- Keyboard-accessible QSO entry with callsign, frequency, UTC timestamp, mode, signal reports, and optional Maidenhead grid
- Local contact table, live UTC clock, summary counters, editable/deletable records, and reload persistence in `localStorage` mirrored to IndexedDB with duplicate-safe migration
- ADIF 3.1.8 ADI serialization/parsing for multiple QSOs, including preservation of unfamiliar fields and declared types
- Four- and six-character Maidenhead validation, grid-centre coordinates, great-circle distance, and initial bearing
- Unit and React integration tests, strict TypeScript checking, and a production build

The current UI also includes a live ADIF import/export workbench and an offline SVG contacts map. A generic Cabrillo v3 serializer is implemented. The app also includes configurable home-grid routes and an installable production service worker for offline use.

![Gridline's first tested QSO entry](docs/images/001-first-logger.png)

## Planned milestones

- Keyboard-first QSO entry with callsign, band, mode, UTC, signal-report, and grid validation
- Durable offline storage, searching, editing, duplicate detection, and station statistics
- ADIF 3.1.7 import/export and contest-ready Cabrillo export
- Maidenhead locator conversion, contacts map, distance/bearing calculations, and worked-grid summaries
- Installable offline PWA and a publicly hosted sample-data demo
- Automated unit, integration, accessibility, and browser tests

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
