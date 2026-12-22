# Phase 6 — Final quality assurance

**Status:** Automated QA strengthened and locally passing; physical-device and final release gates remain open.

## Changes made during QA

- Navigation now exposes the active view with `aria-current="page"`, rather than relying only on a visual active class.
- Keyboard interaction is covered for switching between Workout, Progress, and History.
- Visible keyboard focus styling now includes links and select controls, in addition to buttons, inputs, and textareas.
- The preview service worker uses a versioned cache, isolates reads to its own cache, and awaits cache writes before completing fetch handling.

## Verification snapshot

- Node suite: 78 passed, 0 failed.
- Playwright: 40 passed, 0 failed across Chromium desktop, Chromium mobile emulation, Firefox, and WebKit.
- GitHub Actions run #92 completed successfully, including the expanded browser matrix.
- Automated axe scans: WCAG 2.1 A/AA checks on Workout, Progress, and History in each browser project.
- Keyboard checks: current-page announcement, Enter-key navigation, and visible focus on links/selects.
- Offline shell reload, v3/v4 restore, editing, persistence, and responsive checks remain green.
- `git diff --check` was clean in the local verification snapshot.

## Remaining manual QA

- Real Android install and standalone-mode verification.
- Actual device checks for offline relaunch, persistence, and file-picker backup/restore.
- Manual screen-reader walkthrough on at least one supported platform.
- Review deployment/root-path assumptions before preparing a release candidate.

Phase 6 is not complete until manual checks and the remaining release gates are recorded. No production cutover is included in this phase.

## Confirmed feature-parity requirement

The legacy root app includes an optional body-weight log UI. The rebuild currently preserves body-weight records in schema, migration, validation, and backups, but does not yet expose a new entry/history UI. The user has confirmed that this feature must be retained and restored before cutover. It will be treated as a required feature-parity item in the remaining implementation and QA work, not as an optional removal decision.

Body-weight logging will remain optional and user-controlled. It will not introduce automatic targets, weight-loss prompts, or judgemental feedback.
