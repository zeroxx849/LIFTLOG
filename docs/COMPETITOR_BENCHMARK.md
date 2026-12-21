# LIFTLOG competitor benchmark

Research checked: 21 December 2026. This is a feature and workflow benchmark based on publicly available product pages and help documentation, not a claim that every platform or subscription tier was tested hands-on.

## Products reviewed

| Product | Strong patterns worth learning from |
| --- | --- |
| Hevy | Previous performance beside each set; reusable routines; flexible set counts; warm-up/drop/failure set types; automatic rest timers; exercise notes; complete exercise history; charts; offline workout support. |
| Strong | Deliberately simple logging; custom exercises and routines; supersets; RPE; custom timers; progression charts; CSV export and cloud backup. |
| JEFIT | Large exercise library; exercise history; rest timers; supersets; set types; recovery and movement-balance analysis; adaptive plans. |
| Fitbod | Exercise suggestions account for equipment, recovery, user feedback, and prior training; skipped/replaced exercises inform future suggestions. |

## Product decisions for LIFTLOG

1. **Logging reliability before clever analytics.** Draft edits must survive navigation and session metadata changes. Only explicitly completed sets may enter saved workout history.
2. **Previous performance in context.** Show the previous session's load and reps while entering the current session, without forcing a user to chase a separate history screen.
3. **Flexible sessions.** Keep Push/Pull/Legs as a convenient starting point, but plan custom exercises, editable set counts, and eventually reusable routines.
4. **Rest timer as a per-session workflow.** Keep a dependable timer with pause, skip, and add-time controls. Per-exercise defaults can follow.
5. **Progress should explain itself.** Show history, volume, rep/load trends, and estimated strength only with clear limitations. Do not present estimates as measured strength.
6. **Data ownership is a feature.** Preserve local-first use, transparent migration, validated JSON backup/restore, and a portable export format.
7. **Recovery features should inform, not command.** Any future recovery view should be descriptive and optional, never a prescriptive readiness score or pressure to train.
8. **Avoid feature bloat.** Social feeds, photo-first progress, AI workout prescriptions, and subscription-style complexity are not rebuild priorities.

## Current architecture gap

The v5 model now stores load, reps, and set type per set, with separate exercise-level notes. A tested v4-to-v5 migration preserves historical values by assigning each old rep entry the exercise's recorded load. v3 data migrates directly to v5. The preview now exposes per-set load and set-type controls. Advanced features should continue to build on this explicit set model rather than flattening records.

## Sources

- Hevy feature overview: https://www.hevyapp.com/
- Hevy workout logging guide: https://www.hevyapp.com/features/track-workouts/
- Strong feature overview: https://www.strong.app/
- JEFIT feature overview: https://www.jefit.com/features
- Fitbod exercise selection explanation: https://help.fitbod.me/hc/en-us/sections/360001078993-Understanding-Fitbod-How-It-Works
