# AGENTS.md

Conventions for anyone (human or agent) changing this repo.

## Shape of the app

- **Build-free static PWA.** Deployed as-is, including under GitHub Pages subpaths, so keep every local URL relative. No bundler, no framework, nothing to `npm install` for the app.
- **Runtime dependencies:** `supabase-js` and ZXing, both pinned and served from `assets/vendor/`. ZXing is lazy-loaded by `scanner.js` only on browsers without a native `BarcodeDetector`. The service worker caches both. The app must keep working when either fails to load.
- **Classic scripts, global functions, inline `onclick` handlers.** Load order in `index.html` matters: `config → units → db → logic → sync → scanner → ui → fx → fluids → history → file → today → insights → notify → cuff → snap → snapguess → scribe → phototest → medcheck → recalls → handoff → highlights → record → v| File | Owns |
|---|---|
| `index.html` | The app shell and the script order. |
| `sw.js` | Service worker: caches the app shell. Every script file must be in its `SHELL` list. |
| `manifest.webmanifest`, `assets/icons` | Install name and icons. |
| `assets/css/tokens.css` | Design tokens (colours, type, space, motion) and dark mode. |
| `assets/css/app.css` | All styles, built on the tokens. |
| `assets/img` | Illustrations for empty states and first-run screens. |
| `assets/vendor` | Pinned `supabase-js` and ZXing. |
| `assets/js/config.js` | Deployment config: Supabase URL and anon key, the push public key. Public values only. |
| `assets/js/units.js` | Unit conversion, ingredient-line parsing, name normalisation. Pure. |
| `assets/js/db.js` | IndexedDB stores and the sync outbox. |
| `assets/js/logic.js` | Coverage, nutrition, profile fit, restock math, care-day and due-alert rules. Pure, unit-tested, copied to the server (see `scripts/sync-shared.js`). |
| `assets/js/sync.js` | Supabase auth, push/pull, photo upload/download, Edge Function calls. |
| `assets/js/scanner.js` | Camera barcode scanning (native detector or ZXing). |
| `assets/js/ui.js` | Core screens and sheets, `State` and shared helpers. |
| `assets/js/fx.js` | The celebration animation when something gets done. |
| `assets/js/fluids.js` | Fluid balance: outputs, the In/Out card and sheet, fluid in food, weights, the care day. |
| `assets/js/history.js` | Entry history and restore, recent changes, the 30-day Trash, extra photos per entry. |
| `assets/js/file.js` | The patient file (summary, care team, labs, visits, documents, updates, export) and the Kitchen tab. |
| `assets/js/mealplan.js` | Starter meal plans for the Kitchen: the renal-friendly starter recipes and the week plan (menu, snacks, shopping list, store checks, questions for the doctor). Generic content only, no names or family health details. |
| `assets/js/today.js` | The Today screen, the Medicines screen and the How-to guide. |
| `assets/js/insights.js` | Insights: timing review, patterns, AI-drafted schedules that need an approval first, sourced answers. |
| `assets/js/notify.js` | Phone notification settings and the test button. |
| `assets/js/cuff.js` | Blood pressure cuff over Bluetooth, or a photo of its screen. |
| `assets/js/snap.js` | Snap it: one photo reader for devices, bottles, lab reports and cards. |
| `assets/js/snapguess.js` | Snap it for food, drinks and outputs: the best-guess card, less likely choices, "it could also be". |
| `assets/js/scribe.js` | Scribe: visit notes from typed or heard words, turned into a Visit form. |
| `assets/js/phototest.js` | Photo reader test, run on known photos before relying on Snap it. |
| `assets/js/medcheck.js` | Compare medicine sources side by side. No AI. |
| `assets/js/recalls.js` | Recall check: FDA recalls that could cover a saved medicine. No AI. The matching rules are in `logic.js` (`recallsFor`). |
| `assets/js/handoff.js` | Catch me up: the shift handoff. |
| `assets/js/highlights.js` | Highlights pulled from long notes, and suggestions for the file. |
| `assets/js/record.js` | Record a conversation and keep it as an Update. |
| `assets/js/voice.js` | Say it: quick entries by voice or typing. |
| `assets/js/ask.js` | Ask the file: answers only from what is saved, with sources. |
| `assets/js/capture.js` | The center + button, and the daily exercise checklist. |
| `assets/js/onboarding.js` | First run, Google sign-in and the consent notices. |
| `assets/js/yourdata.js` | Your data: export, leave, delete my account, delete the family. |
| `assets/js/reports.js` | "This was wrong?" reports on AI results and help. |
| `assets/js/simple.js` | The large-text simple view for one person, locked on a device. |
| `assets/js/app.js` | Boot, data loading, write actions, sample data. |
| `assets/js/nav.js` | Back button, unsaved-changes prompts, keeping typed text through background sync. |
| `supabase/migrations` | Schema and RLS. Every synced table needs `id`, `household_id`, `updated_at`, `deleted`. Never edit a migration that has been merged; add the next number. |
| `supabase/config.toml` | Local stack settings for `supabase start` (realtime and studio are off; the app does not use them). |
| `supabase/templates` | The sign-in code email. |
| `supabase/functions/brain` | All Claude calls, one JSON schema per mode. |
| `supabase/functions/lookup` | Open Food Facts, USDA, openFDA (labels and recalls) and Twilio phone lookups. |
| `supabase/functions/account` | Export log, leave, delete my account, delete the family, and the daily erase job. |
| `supabase/functions/notify` | Phone notifications, run every 10 minutes by a scheduled job. |
| `supabase/functions/_shared` | CORS headers, Web Push, and `carelogic.ts` (generated; do not edit). |
| `scripts/setup-supabase.sh` | One-command setup of a hosted project: migrations, all four functions, secrets. |
| `scripts/check.js` | Syntax, local references, inline handlers, the `SHELL` list. |
| `scripts/logic-test.js` | Unit tests for `units.js` and `logic.js`. |
| `scripts/sync-shared.js` | Copies `units.js` and `logic.js` into `_shared/carelogic.ts`; `--check` fails when it is out of date. |
| `scripts/webpush-test.mts` | Checks the push encryption and VAPID header. |
| `tests/live` | App and function tests against a real Supabase stack (see tests/README.md). |
| `tests/sql` | Migrations, family roles and privacy rules in an in-memory Postgres. |
| `legal` | Privacy, terms and health-data notices. |
| `docs/design.md` | What the app does and why. |
| `docs/decisions.md` | Public summary of the design decisions that code comments point to (P-020 and the rest). |

## Rules of thumb

- Local IndexedDB is the source of truth. Every write goes through `DB.put`, which queues it for sync. Deletes are soft (`deleted: true`).
- A write that happens after waiting on the network uses `DB.update(store, id, fn)`, which re-reads and writes atomically, so it cannot undo a change made meanwhile.
- Only one sync runs at a time (`Sync.run` is single-flight).
- A new field on a synced record needs a matching column in a new migration, or the upsert fails.
- New script files must be added to the `SHELL` list in `sw.js`; `npm run check` enforces this.
- Keep AI behind the Edge Function. Never put an API key in the client.
- Health features are decision support. Keep the "bring this to her doctor" framing.

## Before finishing

Run `npm test`. It checks syntax, local references, that inline handlers resolve to globals, and runs the logic tests. If you touched sync, the schema or the functions, also run the live tests in `tests/` against `supabase start`.
