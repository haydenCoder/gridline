# Gridline

Gridline is a local-first amateur-radio logbook built with React, TypeScript, and IndexedDB.

The goal is a fast, reliable station workspace for logging contacts, inspecting Maidenhead-grid activity, and exchanging standards-compliant ADIF and Cabrillo files. Data stays in the browser; no account is required.

## Status

Early development. The current roadmap and implemented features are recorded here as the project develops; unimplemented items are not presented as working features.

## Planned milestones

- Keyboard-first QSO entry with callsign, band, mode, UTC, signal-report, and grid validation
- Durable offline storage, searching, editing, duplicate detection, and station statistics
- ADIF 3.1.7 import/export and contest-ready Cabrillo export
- Maidenhead locator conversion, contacts map, distance/bearing calculations, and worked-grid summaries
- Installable offline PWA and a publicly hosted sample-data demo
- Automated unit, integration, accessibility, and browser tests

## Develop

Requires Node.js 22.12 or newer.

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
