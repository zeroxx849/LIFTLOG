# Phase 1 — Foundation audit

**Audit date:** 2026-12-21  
**Repository:** `zeroxx849/LIFTLOG`  
**Audited branch:** `rebuild/v1-foundation`  
**Audited HEAD:** `b71c6a9c8e7c474c6f71e779c842b451d639f0d3`  
**Production/main branch:** Not modified.

## Executive result

The rebuild has a sound dependency-light starting structure: domain logic, browser storage, workout-session logic, timer logic, a centralized personal programme, a preview UI, and automated Node tests. The latest CI run for the audited HEAD completed successfully.

The foundation is **not yet ready to be treated as release-ready**. Several correctness and reliability gaps remain. The most important are migration edge cases, metrics that still assume the old Push/Pull/Legs model, and the lack of durable draft persistence.

This audit records findings and establishes the order for addressing them. It does not silently change product behaviour or migrate the production app.

## Findings

### P1 — Correctness and data integrity

1. **v4 migration can reject an otherwise recoverable backup.**  
   `migrateV4ToV5` copies `preferences.restSeconds` whenever it is an integer, but v5 validation only accepts 15–600 seconds. Values outside that range make the migrated store fail validation. The migration also skips some invalid exercises but does not consistently isolate malformed workout metadata or invalid body-weight entries; a single remaining invalid record can cause the complete migration to fail validation.

2. **Weekly workout-type summary is stale.**  
   `getWeeklySummary` only counts `Push`, `Pull`, and `Legs`, while the active programme uses five different session names. The session total and volume may be correct, but the by-type breakdown reports zero for the active programme.

3. **Progress and previous-performance views rely on array order.**  
   The UI uses the first matching workout as the latest entry. New sessions are prepended, but imported/restored data is not normalised to a guaranteed chronological order. Older or externally produced backups can therefore show a non-latest session as latest.

4. **Backup restore does not explicitly support a versioned v3 store.**  
   The restore path migrates v4 and unversioned legacy backups, and validates v5. A backup explicitly marked with schema version 3 is rejected rather than routed through a deliberate v3-to-v5 migration path.

### P2 — Reliability and feature completeness

5. **Unfinished workout drafts are memory-only.**  
   Drafts survive switching between workout types, but are lost on refresh, tab closure, browser restart, or an unexpected page failure.

6. **Timer edge cases need more coverage.**  
   The timer's domain functions are small and testable, but the UI behaviour around adding time after completion, pausing/resuming, skipping, and switching pages needs dedicated interaction tests.

7. **History management is incomplete.**  
   Saved workouts can be deleted and backups can be exported/restored, but editing a saved session is not available. Restore feedback also needs to surface validation details clearly enough to diagnose a rejected backup.

8. **Body-weight data is present in the schema and migrations but not exposed in the rebuild UI.**  
   It is not currently possible to add or review body-weight entries in the preview.

9. **The preview is not yet the installable PWA target.**  
   The root manifest and service worker describe the legacy root application. The preview page does not register a preview-scoped service worker or link a matching manifest. Offline and installability claims must wait until the preview/production routing is designed and tested.

10. **No automated browser test suite is committed.**  
    Browser-level checks were performed in a temporary sandbox, but the repository CI currently runs syntax checks and Node tests only. Regressions in navigation, responsive layout, browser storage, and timer interactions are not continuously caught by CI.

### P3 — Maintainability and product quality

11. **The UI module has too many responsibilities.**  
    `src/ui/app.js` currently owns rendering, navigation, session lifecycle, event wiring, backup flows, and timer orchestration. It is workable at this size but will become difficult to extend safely. Feature-level UI/controller modules should be introduced when the relevant areas are developed.

12. **The store validator and migration contracts need stronger boundary tests.**  
    The validator checks important core fields, but there is limited coverage for malformed nested values, extreme numeric values, duplicate or unusual exercise names, and migration inputs with mixed valid/invalid records.

13. **Documentation has drifted.**  
    Parts of the rebuild plan still describe earlier v4-era status and delivery steps, while the implementation is now v5 with the five-session programme. The plan should be reconciled after the foundation fixes, not treated as a precise description of current release readiness.

14. **The project has no explicit dependency or browser support policy beyond Node 20+.**  
    The dependency-light approach is appropriate, but supported browsers, minimum feature requirements, and the intended deployment path should be recorded before release.

## Verified strengths

- The active branch is isolated from `main`.
- The v5 schema stores load, repetitions, and set type per set.
- v3 legacy data has a direct migration path; v4 data has a separate v5 migration path.
- The browser store validates writes and does not overwrite malformed current data during load.
- Workout sessions save completed sets only.
- The approved five-session programme is centralised in one module.
- The latest GitHub Actions run for the audited HEAD completed successfully.
- A prior temporary Chromium check covered mobile and desktop rendering, basic session switching, set completion, timer display, and saving a workout. That check is useful evidence but is not a committed, repeatable CI test.

## Recommended remediation order

1. Fix and expand migration/restore correctness tests (findings 1 and 4).
2. Make metrics and latest-record selection independent of legacy workout types and array ordering (findings 2 and 3).
3. Define and implement safe draft persistence (finding 5).
4. Add timer and history interaction coverage; improve restore diagnostics (findings 6 and 7).
5. Decide how body-weight tracking fits the product (finding 8).
6. Define preview/production PWA routing and offline strategy (finding 9).
7. Add repeatable browser automation to CI (finding 10).
8. Refactor UI responsibilities and reconcile documentation/support policy (findings 11–14).

## Phase 1 exit criteria

Phase 1 is complete when the findings are understood, prioritised, and documented, the current branch and CI state are known, and the next implementation sequence is agreed. The findings above are not marked fixed by this audit. Remediation should be done in later milestones with targeted tests and separate commits.
