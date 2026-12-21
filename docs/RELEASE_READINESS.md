# Phase 4 — Reliability and release readiness

**Status:** Implemented on `rebuild/v1-foundation`; production cutover remains blocked pending final review.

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

Playwright and axe-core are development dependencies. CI runs syntax checks, the Node domain/storage suite, and Chromium browser tests through `npm run test:e2e`.

Browser tests cover mobile layout, exercise guidance, warm-up insertion, completed workout persistence, v3/v4 backup restore, history editing/cancellation, service-worker scope, offline shell access, and automated WCAG 2.1 A/AA scans of the Workout, Progress, and History screens.

## Current verification

- Node suite: 78 tests passing.
- Chromium E2E suite: 8 tests passing, including three primary-screen accessibility scans.
- Mobile viewport: 390px; desktop browser default viewport also exercised.
- Offline mode tested after service-worker control is established.
- CI installs Chromium and runs browser tests on pushes to the rebuild branch.

## Boundaries and remaining release checks

- Install prompts and standalone behaviour still need manual checks on target devices and browsers.
- Automated browser coverage currently targets Chromium; Safari/WebKit and Firefox are not in CI.
- Browser storage remains device/browser-local; there is no account or cloud sync.
- Unfinished drafts remain local-only and are not included in completed-history JSON backups.
- Optional body-weight history remains supported in the data model and backups, but no new entry/chart UI has been added.
- The root legacy app, its manifest, and its service worker remain unchanged.
- No production deployment, branch merge, or root-app cutover is authorised by this phase.
