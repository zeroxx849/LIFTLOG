# LIFTLOG structured rebuild

## Working strategy

The rebuild is developed on `rebuild/v1-foundation`. The existing `main` branch remains the stable reference until the replacement application has feature parity and passes its checks.

The current application is a single-page HTML/CSS/JavaScript PWA. Its original localStorage key is `liftlog-v3`, with this shape:

- `log[]`: workouts with `id`, `t`, `type`, `energy`, `ex`, and `note`
- `ex[name]`: `w` (kilograms) and `r[]` (repetitions)
- `bodyweight[]`: entries with `t` and `kg`
- `rest`: rest timer duration in seconds

## Target architecture

Keep the first rebuild dependency-light and browser-native. Organize the application by responsibility:

- `src/domain/`: canonical data schema, validation, migration, and training calculations
- `src/storage/`: persistence adapters and backup/restore
- `src/features/workouts/`: workout session state and logging
- `src/features/progress/`: training trends and summaries
- `src/features/history/`: session history and record management
- `src/ui/`: rendering, components, and event wiring
- `test/`: automated domain and migration tests

Use native ES modules first. Add a build tool only when it solves a concrete need; avoid adding framework and dependency overhead before the domain model is stable.

## Canonical data model v5

```js
{
  schemaVersion: 5,
  preferences: { restSeconds: 90 },
  workouts: [{
    id: "stable-id",
    performedAt: 1700000000000,
    type: "Push",
    energy: "Good",
    exercises: {
      "Incline dumbbell press": {
        notes: "",
        sets: [
          { weight: 20, reps: 8, type: "working" },
          { weight: 20, reps: 8, type: "working" },
          { weight: 17.5, reps: 7, type: "drop" }
        ]
      }
    },
    notes: "Controlled reps"
  }],
  bodyweightEntries: [{
    recordedAt: 1700000000000,
    kilograms: 65.4
  }]
}
```

## Set-oriented v5 schema and migration\n\n- Every saved set owns its load, repetitions, and type (`working`, `warmup`, `drop`, or `failure`).\n- Exercise-level notes are retained independently of workout notes.\n- v4 history migrates by converting each old rep entry into a set with the historical exercise-wide load; no historical values are guessed.\n- v3 legacy data migrates directly to v5.\n- The old `liftlog-v4` and `liftlog-v3` storage keys are retained as rollback sources.\n- New drafts are seeded from previous per-set performance, but only completed sets are saved.\n\n## Migration and data safety

- Never overwrite the old `liftlog-v3` value during the initial migration.
- Convert old workout and body-weight entries into the v4 model.
- Keep valid records and report invalid records rather than silently discarding the whole history.
- Validate restored backups before writing them.
- Make persistence writes report success or failure before showing a saved state.
- Keep export and restore available throughout the migration.
- Add an explicit backup step before any destructive storage transition.

The v4 schema, legacy migration, validated browser storage, workout-session state module, and rest-timer module are implemented on the rebuild branch. A separate preview app now exercises those modules without replacing the root app. The v4 data model still stores one weight per exercise and a flat reps array; a set-oriented schema upgrade is required before adding per-set load and set-type features.

## Existing product requirements to preserve

- Push, Pull, and Legs workout selection
- Good, Average, and Low energy session options
- Configurable rest timer and set completion
- Exercise weight, sets, and repetitions
- Previous-session context and personal best context
- Session notes
- Weekly consistency and training volume summaries
- Estimated strength trend charts with clear caveats
- Optional body-weight history
- Workout history, deletion, JSON export, and restore
- Responsive installable PWA and offline shell

## Delivery sequence

1. **Foundation (complete):** schema v5, v3/v4 migration, tests, and rebuild documentation.
2. **Domain and storage (complete for v5):** per-set validation, reliable persistence, v4/v3 migration, backup format, and migration-on-read.
3. **Feature modules (implemented; UI integration in progress):** workout draft state, completed-set-only saving, and rest-timer behavior.
4. **Preview interface (in progress):** a separate mobile-first workout, progress, and history experience is available under `preview/`; it is not the production entry point.
5. **Schema evolution:** design and test a set-oriented schema migration before adding per-set loads, warm-up/drop/failure set types, and exercise-level notes.
6. **PWA and quality:** service worker versioning, offline behavior, browser-level interaction tests, and migration testing.
7. **Cutover:** switch the root app only after feature parity, tests, and a recoverable data migration are demonstrated.

## Initial non-goals

- No account system or cloud sync until the local data model and offline behavior are dependable.
- No AI-generated workout prescriptions as a substitute for user judgment or qualified coaching.
- No destructive rewrite of the existing `main` branch.

## Personalized training plan (preview implementation)

The rebuild preview now offers the user's five focused sessions:
- Sunday: Chest + Triceps
- Monday: Back + Biceps
- Tuesday: Quadriceps + Calves
- Wednesday: Recovery
- Thursday: Shoulders
- Friday: Hamstrings + Glutes + Core
- Saturday: Recovery

Each planned exercise includes a starting set count, target repetition range, and individual rest duration. Rest starts after a completed non-final set; the final set does not trigger an unnecessary timer. Users can still add/remove sets and log actual completed performance. This is a user-specific starting template, not an automatic prescription to train through fatigue.

## Workout programme module

The approved personal five-session programme is centralized in `src/features/workouts/program.js`. It defines each training day, exercise, starting set count, repetition target, and per-exercise rest duration. The UI consumes this single source of truth, and `test/workout-program.test.js` checks the schedule, timer settings, exercise exclusions, and previous-performance seeding.


## Phase 2 — Progress and analytics (implemented)

The progress dashboard and calculation layer are implemented. See [PROGRESS_ANALYTICS.md](./PROGRESS_ANALYTICS.md) for metric definitions, caveats, and verification. Coverage includes exercise history and records, estimated strength trends, weekly/monthly volume, period comparisons, monthly consistency, and primary-target muscle-group activity. Automated domain tests and temporary browser checks passed. The remaining work is to continue with the next roadmap phase; this does not imply production release readiness.

## Phase 1 audit closeout — 2026-12-21

The foundation audit is formally complete as a discovery and prioritisation milestone. See [FOUNDATION_AUDIT.md](./FOUNDATION_AUDIT.md) for the current audited HEAD, verification snapshot, resolved and open findings, and remediation order.

This closeout does not certify release readiness. Open items include migration/restore edge cases, previous-session ordering for imported data, durable workout drafts, repeatable browser tests in CI, PWA/offline routing for the preview, and remaining UI/support-policy work. These remain tracked for later implementation phases.

Phase 2 — Progress and analytics — is implemented and verified separately. The next implementation milestone is Phase 3 — Workout Experience. The development branch remains isolated; no merge, production deployment, or root-app cutover is authorised by this documentation update.

## Phase 3 — Workout experience (implemented)

See [WORKOUT_EXPERIENCE.md](./WORKOUT_EXPERIENCE.md) for the full behaviour and verification record.

Delivered:
- Durable, validated local drafts with recovery after reload and explicit discard.
- Previous-session seeding based on the latest performed timestamp.
- Optional warm-up set insertion and separate working-set addition.
- Expandable exercise setup and technique guidance for the full approved programme.
- Two alternatives per planned movement, with completed-set preservation during substitutions.
- Rest-timer completed state, restart, post-expiry extension, pause/resume, and skip.
- Automated domain/storage tests and temporary Chromium verification at mobile and desktop widths.

Phase 3 does not make LIFTLOG production-ready. Browser automation is not yet part of CI, drafts are local-only and excluded from completed-history backups, saved workout editing remains deferred, and PWA/offline routing still requires a separate release milestone.

## Phase 4 — Reliability and release readiness (implemented on rebuild branch)

See [RELEASE_READINESS.md](./RELEASE_READINESS.md) for implementation details and remaining release checks.

Delivered:
- Hardened v3/v4 migrations and backup restore, with per-record warnings and rejection of wholly unrecoverable imports.
- Restore diagnostics surfaced in the UI.
- Previous-session seeding uses chronological performed timestamps.
- Completed workout records can be edited or cancelled without mutating history prematurely.
- The preview has its own scoped manifest and offline service worker; the legacy root PWA is untouched.
- Playwright browser checks run in CI alongside the 78-test Node suite and automated accessibility checks.

This milestone does not authorise production release. Cross-browser/device installation checks, final accessibility review, and explicit approval for cutover remain required.
