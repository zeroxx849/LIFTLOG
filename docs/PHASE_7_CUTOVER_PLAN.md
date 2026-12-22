# Phase 7 — Controlled cutover plan

**Status:** Discovery and planning started. No root files changed, no deployment created, and no production action authorised.

## Current repository state

- Stable production reference: `main`, currently at `982a0454612fc32727fb4af72f462024881a69b9`.
- Rebuild release work: `rebuild/phase-5-compatibility`.
- Rebuild branch is 93 commits ahead of `main` and 0 commits behind after fetching full history.
- `main` remains unchanged.
- Root production entry points on `main`: `index.html`, `manifest.json`, and `service-worker.js`.
- No root hosting configuration such as `vercel.json`, `.vercel/project.json`, or `netlify.toml` is present in the repository.
- The connected Vercel team currently reports no Git-linked projects. The approved Vercel desktop sandbox is only a test environment, not a production deployment target.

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

## Root-path adaptation required before release

The preview currently assumes it lives under `/preview/`:
- `preview/index.html` references `../src/ui/styles.css` and `../src/ui/app.js`.
- Its manifest and service worker are scoped to `/preview/`.
- Its service worker cache is intentionally preview-specific.

A root release candidate must be prepared separately with:
- Root-relative module and stylesheet paths.
- A root manifest with the correct start URL, scope, and icon paths.
- A root-scoped service worker with a distinct cache namespace and deliberate cleanup rules.
- Tests proving that the legacy worker/cache is replaced safely and that the preview worker cannot interfere with root scope.
- Correct install metadata for Android and Apple devices.

Do not copy the preview worker or manifest unchanged to the root.

## Required release sequence

1. Confirm the hosting provider, production domain, repository connection, and deployment target.
2. Verify the restored optional body-weight entry/history UI and its backup/migration compatibility.
3. Complete Phase 5 physical-device checks and Phase 6 manual QA.
4. Prepare the root-path release candidate on the rebuild branch without touching `main`.
5. Run the complete test suite and verify the exact release commit in CI.
6. Export a backup from the actual device/browser; verify it parses and contains the expected historical record counts.
7. Test legacy v3 migration and v5 reload using copies of real-format data in an isolated browser profile.
8. Rehearse service-worker update, rollback, and forward recovery without deleting either storage key.
9. Present the exact cutover diff, hosting actions, data implications, and rollback limitations for explicit user approval.
10. Only after approval, merge/deploy and verify the production root app.

## Current blockers

- Hosting provider and production deployment target are not identified.
- Physical Android installation and file-picker checks are not complete.
- Expanded GitHub Actions run #99 passed. The additional v5 body-weight backup-restore browser test is pending in run #104.
- Manual screen-reader/device QA is outstanding.
- Restored optional body-weight logging UI entry, reload persistence, and deletion are covered by the passing run #99; backup-restore ordering is covered by the pending run #104.
- Rollback to the legacy UI is not a full data-compatible rollback for workouts recorded after v5 cutover.

## Safety boundary

This document is a plan only. It does not authorise merging, deployment, root-file replacement, destructive storage changes, or modification of `main`. Those actions require explicit approval after the release candidate and its risks are presented.
