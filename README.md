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

The **Cabrillo** panel now offers direct export/import switching. Native `.cbr` / `.cab` files up to 2 MiB can be read locally and edited before preview. Import accepts only the defined generic/checklog RST-and-grid field order, validates actual UTC calendar dates and chronological rows, and filters duplicates before insertion. It is bounded to 20,000 QSOs. Unsupported headers and changed layouts are rejected; IDs and original milliseconds are not invented. Selected files stay attached through preview and discard actions; Clear import resets both the text and native file list. No profile settings are replaced by an imported station header.

The UI includes a live ADIF import/export workbench and an offline SVG contacts map. The **Cabrillo** tab provides a station-profiled Cabrillo 3.0 exporter with persisted station fields, normalized callsigns/grids, mode abbreviations (SSB → PH, RTTY → RY, FT4/FT8/JS8 → DG, PSK31 → PK), and `.cbr` downloads.

The **Backup / Restore** tab saves contact records, not station or application preferences. Its versioned JSON format is Gridline-specific, not a replacement for ADIF/Cabrillo interchange. Restore skips existing IDs and matching QSOs rather than overwriting the current log; duplicate records within a backup are also skipped. Files are read locally at up to 2 MiB, with every record validated before preview. Invalid calendar dates are rejected rather than silently shifted to another day; valid leap-day values and UTC milliseconds survive restoration.

Cabrillo support is an intentionally bounded **generic RST + grid / checklog** profile. It neither calculates claimed scores nor invents contest-specific exchanges. Configurable home-grid routes use grid-square centres rather than exact addresses. The production service worker installs all generated JavaScript and CSS into Cache Storage on first load; the offline fallback does not depend on a previously warmed HTTP cache. Only successful root/index HTML navigations can replace that application shell, so visiting the project SVG cannot turn it into an SVG document.

## Research-backed format choices

The WWROF QSO specification uses UTC `YYYY-MM-DD` and four-digit `HHMM`. It defines the final `0`/`1` field as a **transmitter ID**, not a duration, seconds value or score; this bounded importer accepts only `0` and explicitly rejects multi-transmitter `1`.[1] The header specification requires chronological QSO rows and documents minute-level UTC granularity. Operator-name and repeated `OPERATORS` lines are limited as defined by that source; the implementation uses bounded lines and preserves a parsed operator list rather than silently concatenating duplicate headers.[2]

The input contract is deliberately narrower: Gridline’s fixed RST-and-grid generic/checklog field order, selected station headers, basic offline callsign/grid validation and no claimed contest score. It is not a general Cabrillo contest parser or a sponsor-rule validator. PH maps to SSB and RY to RTTY; DG remains generic, so an original FT4/FT8/JS8 subtype cannot be reconstructed. Imported contacts get fresh internal IDs and `:00.000Z`. Use ADIF for original mode identity and the versioned Gridline JSON backup for internal record IDs/milliseconds.

For local context, OFCA publishes a Hong Kong allocation table for spectrum-management and radiocommunications-system-design reference.[3] Its station-operation guide separately requires the appropriate Amateur Station Licence and compliance with authorised bands, emissions, maximum power and locations.[4] Neither a frequency inside a published allocation nor a VR2-format callsign is treated by these applications as proof of a person's licence or permission to operate. The frequency-bound controls remain private planning limits, not an OFCA authorisation check or a built-in Hong Kong transmit preset.

## Current verification

- 139 automated tests, including safe optional-metadata export failure, matching/mismatching late-station headers and including chronological and strict Cabrillo imports, duplicate preview, real file-read limits, native-control reset behavior and the worker regression that fails on the unpatched SVG-to-shell behavior.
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

Synthetic screenshots show `docs/images/020-cabrillo-import-preview.png` and `docs/images/021-cabrillo-import-mobile.png`. Real browser verification selected a local Cabrillo file, retained its filename through preview/discard, confirmed native file clearing, imported a synthetic QSO after an explicit preview and rejected an out-of-order fixture without changing the stored contact. The 390-pixel view had no page-level horizontal overflow and 44-pixel import buttons.

Implementation is AI-assisted with source, test and browser verification. Screenshots and fixtures are synthetic software tests, not radio contacts, licence checks or proof of manually typed editor time. Logged CQ minutes are not automatically approved reward hours.

## License

MIT

## Sources

[1] https://wwrof.org/cabrillo/cabrillo-qso-data — Cabrillo Specification – QSO Data | World Wide Radio Operators Foundation
[2] https://wwrof.org/cabrillo/cabrillo-v3-header — Cabrillo Specification – Header | World Wide Radio Operators Foundation
[3] https://www.ofca.gov.hk/filemanager/ofca/en/content_144/hk_freq_table_en.pdf — Hong Kong Table of Frequency Allocations
[4] https://www.ofca.gov.hk/filemanager/ofca/en/content_623/rae_annex_a_e.pdf — Operation of Amateur Radio Station in Hong Kong
