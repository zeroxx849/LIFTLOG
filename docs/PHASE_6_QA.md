# Phase 6 — Final quality assurance

**Status:** Automated QA and release-candidate browser verification passed; physical-device and manual accessibility gates remain open.

## Changes made during QA

- Navigation exposes the active view with `aria-current="page"`, rather than relying only on a visual active class.
- The optional body-weight entry/history UI is restored on Progress, with date and kilogram entry, newest-first history, and individual deletion.
- Keyboard interaction is covered for switching between Workout, Progress, and History.
- Visible keyboard focus styling includes links and select controls, in addition to buttons, inputs, and textareas.
- The preview service worker uses a versioned cache, isolates reads to its own cache, and awaits cache writes before completing fetch handling.
- A separate root-path release candidate is prepared with root-relative app and manifest paths and an isolated root service-worker cache.

## Verification snapshot

- Node suite: 78 passed, 0 failed in GitHub Actions run #147.
- GitHub Actions run #99 completed successfully, including syntax validation, Node tests, and the Chromium desktop, Chromium mobile-emulation, Firefox, and WebKit browser matrix.
- The body-weight browser coverage includes entry, reload persistence, deletion, and v5 backup-restore ordering; the additional backup-restore case passed in run #104.
- GitHub Actions run #147 passed 60 browser tests across Chromium desktop, Chromium mobile emulation, Firefox desktop, and WebKit desktop.
- Root release coverage verifies root rendering, manifest paths, legacy root-cache replacement, offline relaunch, and the preview worker's narrower scope.
- Automated axe scans check WCAG 2.1 A/AA on Workout, Progress, and History in each browser project.
- Keyboard checks cover current-page announcement, Enter-key navigation, and visible focus on links/selects.
- Offline shell reload, v3/v4 restore, editing, persistence, and responsive checks remain green.

## Remaining manual QA

- Real Android install and standalone-mode verification.
- Actual device checks for offline relaunch, persistence, and file-picker backup/restore.
- Manual screen-reader walkthrough on at least one supported platform.
- Final manual regression review of drafts, timer, editing, migration, backup/restore, and offline recovery.
- Confirm production hosting and root-path assumptions before any cutover.

Phase 6 is not complete until the manual checks and remaining release gates are recorded. No production cutover is included in this phase.

## Confirmed feature-parity requirement

The legacy root app includes an optional body-weight log UI. The rebuild preserves body-weight records in schema, migration, validation, and backups, and the optional entry/history UI is restored on Progress. Entry, reload persistence, deletion, and v5 backup-restore ordering are covered by passing browser tests.

Body-weight logging remains optional and user-controlled. It does not introduce automatic targets, weight-loss prompts, or judgemental feedback.
