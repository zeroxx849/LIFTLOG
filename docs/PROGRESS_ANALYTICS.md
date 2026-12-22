# LIFTLOG Progress and Analytics

**Status:** Phase 2 implementation on `rebuild/v1-foundation`.

## Included views

- Rolling 7-day and 30-day summaries for sessions, logged sets, and total training volume.
- Comparisons with the immediately preceding equal-length period.
- Weekly volume trend across the latest eight rolling weeks.
- Calendar-month volume and session summaries across six months.
- Per-exercise chronological history, latest logged sets, and best recorded estimated performance.
- Per-exercise records: heaviest logged set, most repetitions in a single set, and best estimated one-rep maximum.
- Per-exercise estimated-strength trend where at least one suitable set is available across multiple sessions.
- Thirty-day muscle-group activity based on the primary target assigned to each known programme exercise.
- All-time session and volume totals.

## Metric definitions and caveats

- **Logged volume:** sum of load × repetitions for every valid recorded set. It includes working, warm-up, drop, and failure set types. It is a logging measure, not a direct measurement of muscle growth or training quality.
- **Estimated 1RM:** Epley estimate, shown only for positive loads and sets of 1–10 repetitions. It is a rough indicator, not a tested maximum. A trend is only drawn when multiple suitable sessions exist.
- **Personal records:** these describe what is in the log. They are not prompts to attempt maximal lifts.
- **Muscle-group activity:** each built-in programme movement is mapped to one primary target. Custom and unrecognised exercises are grouped as Unclassified rather than guessed. This is a simple classification, not a precise estimate of stimulus or recovery.
- **Period comparisons:** rolling 7-day or 30-day current windows are compared with the immediately preceding equal-length window. The boundary is exclusive between periods to prevent a session from being counted twice.
- **Monthly summaries:** volume and session bars use calendar months, not rolling 30-day windows.

## Data handling

- Workout history is sorted by performed timestamp before deriving latest-to-oldest or oldest-to-latest views; imported array order is not trusted.
- Weekly workout-type counts are dynamic and work with the current five-session programme as well as legacy PPL records.
- Invalid or incomplete sets are ignored by metric calculations instead of being coerced into values.
- No body-weight values are used to infer strength, progress, or muscle-group activity.

## Verification

- Added `test/progress-analytics.test.js` for volume, chronological history, personal records, current split summaries, adjacent-period comparisons, weekly trends, calendar-month summaries, muscle-group classification, and estimated-strength trends.
- GitHub Actions syntax validation and `npm test` passed on commit `02d991e63737fe20f24bbd13391160a6c80b272c` (53 tests, 0 failures).
- Temporary Chromium browser checks used seeded test data to inspect weekly and monthly summaries, volume and strength charts, exercise selection, personal records, and responsive layout. No page errors or horizontal overflow were observed at 1280px or 390px viewport widths.
- Browser test data was local to the temporary sandbox and was not committed or used as real training history.

## Deliberate exclusions

Phase 2 does not add body-weight analytics, medical or recovery claims, automated workout changes, AI recommendations, or comparisons against other people. Those would require separate product decisions and, in some cases, more careful evidence than this local workout log can provide.
