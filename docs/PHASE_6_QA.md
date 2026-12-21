# Phase 6 — Final quality assurance

**Status:** Automated QA strengthened and locally passing; physical-device and CI release gates remain open.

## Changes made during QA

- Navigation now exposes the active view with `aria-current="page"`, rather than relying only on a visual active class.
- Keyboard interaction is covered for switching between Workout, Progress, and History.
- Visible keyboard focus styling now includes links and select controls, in addition to buttons, inputs, and textareas.
- The preview service worker now uses a new cache version, isolates reads to its own cache, and awaits cache writes before completing fetch handling.

## Verification snapshot

- Node suite: 78 passed, 0 failed.
- Playwright: 40 passed, 0 failed across Chromium desktop, Chromium mobile emulation, Firefox desktop, and WebKit desktop.
- Automated axe scans: WCAG 2.1 A/AA checks on Workout, Progress, and History in each browser project.
- Keyboard checks: current-page announcement, Enter-key navigation, and visible focus on links/selects.
- Offline shell reload, v3/v4 restore, editing, persistence, and responsive checks remain green.
- `git diff --check` clean; working tree clean after syncing the verified branch.

## Remaining manual QA

- Real Android install and standalone-mode verification.
- Actual device checks for offline relaunch, persistence, and file-picker backup/restore.
- Manual screen-reader walkthrough on at least one supported platform.
- Confirm expanded GitHub Actions run on the release branch.
- Review deployment/root-path assumptions before preparing a release candidate.

Phase 6 is not complete until manual checks and CI are recorded. No production cutover is included in this phase.

## Feature-parity item requiring a decision

The legacy root app includes an optional body-weight log UI. The rebuild currently preserves body-weight records in schema, migration, validation, and backups, but does not expose a new entry/history UI. This is a known feature gap, not a data-migration failure. It must either be restored in the rebuild or explicitly accepted as a deferred/removed feature before cutover. Because body-weight tracking is optional and can be sensitive, no new weight-focused prompts or targets have been added automatically.
