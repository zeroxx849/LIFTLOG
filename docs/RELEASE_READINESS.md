# Phase 4 — Reliability and release readiness

**Status:** Implemented on the rebuild branch; production cutover remains blocked pending final review.

## Data integrity and recovery

- v4-to-v5 migration clamps out-of-range rest preferences to 15–600 seconds and reports the adjustment.
- Invalid v4 workout records, exercises, individual reps, and body-weight entries are isolated with warnings; recoverable records are retained.
- Missing/duplicate v4 workout IDs are replaced with unique migration IDs and reported.
- Invalid optional v4 metadata is normalised with warnings.
- Explicitly versioned v3 backups use the legacy migration path.
- Legacy v3 migration reports malformed exercise and repetition entries.
- A backup with no recoverable records is rejected instead of replacing existing history with an empty store.
- Restore validates the complete candidate before writing. Failed restores leave existing history untouched.
- Migration warnings appear after restore and on startup migration.
- Previous-session prefill selects the latest matching record by `performedAt`, independent of storage order.

## Saved workout editing

- History records have an Edit action.
- Editing reuses workout-entry controls on an isolated in-memory copy.
- Historical sets begin checked so an unchanged save preserves the record.
- Saving replaces the original record by ID; it creates no duplicate and preserves the performed timestamp.
- Cancel returns to History without changing saved data.
- A failed save leaves the existing record unchanged.
- Editing does not overwrite the current unfinished workout draft.

## Preview PWA and offline behaviour

- The rebuild preview has its own `preview/manifest.webmanifest` and `preview/service-worker.js`.
- The worker is scoped to `/preview/`; it does not replace the legacy root service worker.
- The preview shell and ES-module dependencies are precached.
- Navigation is network-first with an offline cached-shell fallback; same-origin assets use cache-first behaviour.
- Cache names are versioned and activation removes only older LIFTLOG preview caches.
- The app shell remains usable offline after the first successful load. Workout data continues to use local browser storage.
- The root application has not been cut over to the rebuild PWA.

## Automated browser checks

Playwright and axe-core are development dependencies. CI runs syntax checks, the Node domain/storage suite, and browser tests through `npm run test:e2e`.

The suite covers mobile layout, exercise guidance, warm-up insertion, completed workout persistence, v3/v4 backup restore, history editing/cancellation, service-worker scope, offline shell access, and automated WCAG 2.1 A/AA scans of the Workout, Progress, and History screens.

## Phase 4 verification snapshot

- Node suite: 78 tests passing.
- Chromium E2E suite: 8 tests passing, including three primary-screen accessibility scans.
- Mobile viewport: 390px; desktop browser default viewport also exercised.
- Offline mode tested after service-worker control is established.

## Phase 5 compatibility update

See [COMPATIBILITY.md](./COMPATIBILITY.md).

- Playwright now covers Chromium desktop, Chromium Pixel 7 mobile emulation, Firefox desktop, and WebKit desktop.
- Local verification: 40 browser tests passed across those four projects; 78 Node tests passed.
- GitHub Actions run #99 completed successfully with syntax checks, the Node suite, and the four-project browser matrix. Run #104 adds explicit v5 body-weight backup-restore coverage and is pending.
- Pixel 7 emulation and WebKit engine tests do not replace physical Android and Apple-device testing.

## Remaining release checks

- Physical Android installation, standalone display, icon/name, restart, offline relaunch, and file-picker backup/restore checks.
- Review any failures from the expanded GitHub Actions browser matrix; run #99 passed.
- Final accessibility and usability review.
- Confirm the production hosting path and root-level manifest/service-worker strategy.
- Prepare and rehearse backup, migration, and rollback before any cutover.
- Browser storage remains device/browser-local; there is no account or cloud sync.
- Unfinished drafts remain local-only and are not included in completed-history JSON backups.
- Optional body-weight history remains supported in the data model and backups; its entry/history UI has been restored on Progress. Entry, reload persistence, and deletion passed in run #99; a dedicated v5 backup-restore ordering test passed in run #104.
- The root legacy app, its manifest, and its service worker remain unchanged.
- No production deployment, branch merge, or root-app cutover is authorised by this phase.
