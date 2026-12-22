# Phase 7 — Controlled cutover plan

**Status:** Root-path release candidate prepared on `rebuild/phase-5-compatibility`. Automated verification passed in GitHub Actions run #127. Production deployment, merge, and cutover have not occurred.

## Current repository state

- Stable production reference: `main`, currently at `982a0454612fc32727fb4af72f462024881a69b9`.
- Rebuild and release-candidate work: `rebuild/phase-5-compatibility`.
- The rebuild branch contains the release-candidate work described below; the latest full-history comparison confirms it is 0 commits behind `main`.
- `main` remains unchanged.
- Production entry points on `main`: `index.html`, `manifest.json`, and `service-worker.js`.
- The rebuild branch contains a separate root-path release candidate in those three files. The `/preview/` app remains available for comparison and testing.
- No root hosting configuration such as `vercel.json`, `.vercel/project.json`, or `netlify.toml` is present in the repository.
- The connected Vercel team currently reports no Git-linked projects. The approved Vercel desktop sandbox is only a test environment, not a production deployment target.

## Root-path release candidate

The root candidate is prepared on the rebuild branch only:

- `index.html` loads `./src/ui/styles.css` and `./src/ui/app.js` from the root path.
- `manifest.json` uses root-relative start URL, scope, and icon paths, with standalone display metadata.
- `service-worker.js` has its own `liftlog-root-shell-v1` cache namespace and precaches the root app shell and module dependencies.
- The root worker removes only older caches in its own namespace plus the known legacy `liftlog-shell-v1` cache after the new shell has installed. It does not delete preview caches or browser storage.
- The preview worker remains scoped to `/preview/` and keeps its separate preview cache namespace.
- Automated browser coverage checks root rendering, root manifest paths, legacy root-cache replacement, preservation of legacy v3 storage and migrated v5 workout history, offline relaunch, and preview-worker scope.
- GitHub Actions run #127 passed the root release checks, root service-worker syntax check, 78 Node tests, and 60 browser tests across Chromium desktop, Chromium mobile emulation, Firefox, and WebKit.

This is a verified release candidate, not a production cutover.

## Storage and migration behaviour

- The legacy app stores completed history in localStorage key `liftlog-v3`.
- The rebuild stores canonical data in `liftlog-v5` and unfinished drafts separately in `liftlog-drafts-v1`.
- The rebuild migrates legacy `liftlog-v3` data into v5 without overwriting the original v3 key.
- Completed-history JSON export does not include unfinished drafts.
- All browser data is local to the device/browser; there is no account or cloud sync.

## Rollback constraint

A code rollback to the current legacy app would make it read `liftlog-v3`, not the newer `liftlog-v5` history. The v5 data would remain in local storage, but the legacy interface would not display or update it. The old app's backup importer also expects the legacy `log[]` format, so a v5 export is not a lossless legacy restore.

Therefore:
- Never delete or overwrite `liftlog-v5` during rollback.
- Do not describe a rollback to the legacy UI as full feature/data rollback.
- If the legacy UI must temporarily be restored, preserve the v5 data and treat the old UI as read-only for new workout logging until the rebuild is restored or a tested compatibility bridge exists.
- Prefer a forward fix to the rebuild where practical.
- Before cutover, test the chosen rollback procedure with copies of representative v3 and v5 data.

## Required release sequence

1. Confirm the hosting provider, production domain, repository connection, and deployment target.
2. Verify the restored optional body-weight entry/history UI and its backup/migration compatibility.
3. Complete Phase 5 physical-device checks and Phase 6 manual QA.
4. Prepare the root-path release candidate on the rebuild branch without touching `main`. **Complete.**
5. Run the complete test suite and verify the exact release-candidate code in CI. **Complete — run #127 passed on commit `4b93e5f7143e2d1d114f04ad831dae31916c8424`.**
6. Export a backup from the actual device/browser; verify it parses and contains the expected historical record counts.
7. Test legacy v3 migration and v5 reload using copies of real-format data in an isolated browser profile.
8. Rehearse service-worker update, rollback, and forward recovery without deleting either storage key.
9. Present the exact cutover diff, hosting actions, data implications, and rollback limitations for explicit user approval.
10. Only after approval, merge/deploy and verify the production root app.

## Current blockers

- Hosting provider and production deployment target are not identified.
- Physical Android installation and file-picker checks are not complete.
- Manual screen-reader/device QA is outstanding.
- Actual-device backup verification, isolated migration rehearsal, and rollback rehearsal remain release gates.
- Rollback to the legacy UI is not a full data-compatible rollback for workouts recorded after v5 cutover.

## Safety boundary

This document is a release-candidate record only. It does not authorise merging, deployment, destructive storage changes, or modification of `main`. Those actions require explicit approval after the release candidate and its risks are presented.
