# LIFTLOG delivery roadmap — final release track

This roadmap supersedes the earlier generic delivery-sequence numbering in `REBUILD_PLAN.md`. It reflects the current implementation and release evidence on `rebuild/phase-5-compatibility`.

## Completed milestones

| Phase | Scope | Status |
|---|---|---|
| 1 | Foundation, schema, migration, and programme | Complete |
| 2 | Progress tracking and analytics | Complete |
| 3 | Workout experience, drafts, guidance, substitutions, and timer | Complete |
| 4 | Reliability, restore safety, history editing, preview PWA, and Chromium CI | Implemented |

## Remaining release track

### Phase 5 — Cross-browser and device compatibility

**Status:** Automated browser matrix and root release-candidate checks passed in GitHub Actions run #127. Physical-device checks remain.

- Run the release E2E suite on Chromium desktop, Chromium mobile emulation, Firefox, and WebKit.
- Define browser support expectations and document engine-versus-device limitations.
- Verify the expanded CI workflow.
- Test actual Android installation, standalone mode, icon/name, persistence, offline relaunch, and backup/restore.

Evidence: [COMPATIBILITY.md](./COMPATIBILITY.md).

### Phase 6 — Final quality assurance and release hardening

**Status:** Automated QA passed; manual device and accessibility gates remain.

- Restore and verify the optional body-weight entry and history UI, preserving migrated records and the existing backup format. **Complete and covered by passing browser tests.**
- Perform final accessibility and usability review across Workout, Progress, History, and the restored body-weight view.
- Verify body-weight entry, persistence, deletion, migration, and backup/restore in automated browser coverage. **Automated coverage passed.**
- Verify responsive layouts and keyboard interaction. **Automated coverage passed; screen-reader review remains.**
- Re-test migration, backup/restore, local drafts, timer, editing, and offline recovery. **Automated coverage passed.**
- Confirm service-worker cache/version update behaviour and production hosting requirements. **Root candidate and worker isolation automated checks passed; hosting confirmation remains.**
- Reconcile documentation, supported browsers, known limitations, and release notes. **Updated.**
- Produce a release-candidate verification record. **Automated record updated; manual gates remain.**

### Phase 7 — Controlled cutover

**Status:** Root-path release candidate prepared and automated checks passed. Production cutover remains blocked.

- Inspect the production root app and hosting configuration.
- Export and verify a user-controlled backup before any data transition.
- Define a non-destructive migration plan and explicit rollback path.
- Stage the rebuilt app at the intended root path and validate manifest/service-worker scope. **Root-path candidate prepared and automated checks passed.**
- Compare feature parity and verify existing legacy data is recoverable.
- Present the exact proposed cutover steps and risks for user approval.
- Only after explicit approval, perform the root-app replacement or production deployment.
- Verify the deployed app, data migration, offline behaviour, and rollback readiness.

## Release gates

- A green CI run is required on the release candidate. **Run #127 passed: 78 Node tests and 60 browser tests across Chromium desktop, Chromium mobile emulation, Firefox, and WebKit.**
- Physical Android installation checks must be recorded; browser emulation is insufficient.
- No known data-loss defect may remain open.
- Backup and rollback procedures must be tested, not merely documented.
- The `main` branch and production deployment remain untouched until explicit approval.
- The production hosting provider and target domain must be confirmed.

Phase 6 QA record: [PHASE_6_QA.md](./PHASE_6_QA.md).

Phase 7 cutover analysis: [PHASE_7_CUTOVER_PLAN.md](./PHASE_7_CUTOVER_PLAN.md). The root candidate is staged on the development branch only; no production deployment or merge has occurred.
