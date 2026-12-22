# Phase 4 — Reliability and release readiness

**Status:** Core reliability work and root-path release-candidate preparation are implemented on the rebuild branch. Automated verification passed; production cutover remains blocked pending physical-device QA, manual accessibility review, hosting confirmation, and explicit approval.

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

## Preview and root PWA behaviour

- The rebuild preview has its own `preview/manifest.webmanifest` and `preview/service-worker.js`, scoped to `/preview/`.
- The preview shell and ES-module dependencies are precached. Navigation is network-first with an offline cached-shell fallback; same-origin assets use cache-first behaviour.
- Preview cache names are versioned and activation removes only older LIFTLOG preview caches.
- A separate root-path release candidate is prepared on the rebuild branch. Its root manifest, app paths, and root-scoped service worker are distinct from the preview configuration.
- The root worker uses a separate cache namespace and removes the known legacy root shell cache only after its new shell has installed. It does not remove preview caches or local workout data.
- Automated root-path tests cover the app shell, manifest paths, legacy cache replacement, offline relaunch, and the narrower preview worker scope.
- The production branch `main` remains unchanged. The root candidate has not been merged or deployed.

## Automated browser checks

Playwright and axe-core are development dependencies. The repository's local development/test tooling requires Node.js 22.12 or newer; CI uses Node 22. This does not change the app's static-browser runtime requirement. CI runs syntax checks, the Node domain/storage suite, and browser tests through `npm run test:e2e`.

The suite covers mobile layout, exercise guidance, warm-up insertion, completed workout persistence, v3/v4 backup restore, history editing/cancellation, preview and root service-worker scope, offline shell access, responsive layout, keyboard navigation, visible focus, automated WCAG 2.1 A/AA scans of the Workout, Progress, and History screens, and optional body-weight entry/history and backup restore.

## Verification snapshot

- GitHub Actions run #127 passed on release-candidate code/test commit `4b93e5f7143e2d1d114f04ad831dae31916c8424`.
- Node suite: 78 passed, 0 failed.
- Browser suite: 60 passed across Chromium desktop, Chromium mobile emulation, Firefox desktop, and WebKit desktop.
- Root service-worker syntax check passed.
- Earlier GitHub Actions run #99 passed the four-project browser matrix; run #104 passed the added v5 body-weight backup-restore ordering test.
- Body-weight browser coverage includes entry, reload persistence, deletion, and v5 backup-restore ordering.
- Pixel 7 emulation and WebKit engine tests do not replace physical Android and Apple-device testing.

## Remaining manual QA and release gates

- Real Android install and standalone-mode verification.
- Actual device checks for offline relaunch, persistence, and file-picker backup/restore.
- Manual screen-reader walkthrough on at least one supported platform.
- Confirm the production hosting path and domain; no Git-linked Vercel production project is currently identified.
- Export and inspect a backup from the actual device/browser.
- Rehearse v3 migration, service-worker update, rollback, and forward recovery with isolated copies of representative data.
- Present the exact cutover diff, hosting actions, data implications, and rollback limitations for explicit approval.

Browser storage remains device/browser-local; there is no account or cloud sync. Unfinished drafts remain local-only and are not included in completed-history JSON backups. Optional body-weight history remains user-controlled and is included in v5 data and backups; no targets or weight-change prompts are introduced.

No production deployment, branch merge, destructive storage action, or root-app cutover is authorised by this phase.
