# Phase 3 — Workout experience

**Status:** Implemented on `rebuild/v1-foundation`  
**Scope:** Session recovery, set entry and warm-ups, exercise guidance, substitutions, and rest-timer recovery.

## Session recovery

- In-progress sessions are stored separately from completed workout history under `liftlog-drafts-v1`.
- Draft writes are validated and performed after edits, set actions, session changes, and page renders.
- Drafts survive refreshes and browser restarts on the same browser/device.
- Separate workout types keep separate drafts.
- Completed sets can remain checked in a draft without being counted in analytics or saved history until the user saves the workout.
- Saving a workout clears its prior draft; drafts whose IDs already exist in completed history are ignored on startup.
- Users can explicitly discard the current draft.
- Drafts are local-only and are not included in the v5 history backup. The History screen states this limitation.
- If draft storage is blocked or corrupt, the app reports that drafts cannot be saved rather than claiming success.

## Set entry and warm-ups

- Existing per-set load, reps, set-type, completion, add, and remove controls remain.
- Users can add an optional warm-up set at the start of an exercise.
- A newly inserted warm-up set starts with no assumed load or rep count; the user enters what they actually perform.
- Working-set addition remains separate.
- Only completed sets enter saved workout history.

## Exercise guidance

Every exercise in the approved programme now has an expandable setup and technique guide. Guidance focuses on stable setup, controlled movement, comfortable range, and common technique risks. Custom movements receive neutral generic guidance. The guide is a reminder, not a substitute for qualified in-person instruction.

## Substitutions

- Each planned movement offers two alternatives.
- Alternatives preserve the original programme's general target and rest interval.
- If no set has been completed, substitution replaces the exercise after confirmation when entries would be reset; previous performance for the alternative is prefilled where available.
- If a set has already been completed, the original movement remains intact and the alternative is added separately. This prevents completed work being relabelled as a different exercise.
- Duplicate exercise names are rejected.
- The alternative list does not reintroduce the movements the user previously ruled out: hack squat, hip thrust, dead bug, or Pallof press.

## Rest timer

- Timer completion remains visible as a completed state.
- The user can restart the full rest duration or add time after completion and resume.
- Pause/resume and skip remain available.
- Timer calculations use an injectable clock in the domain layer for deterministic tests.

## Verification

- Automated tests cover draft persistence, per-draft removal, malformed draft isolation, storage failures, timer restart and extension, optional warm-up insertion, exercise guidance coverage, and substitution behaviour.
- Browser tests in the existing temporary sandbox cover reload recovery, separate workout drafts, save-once behaviour, draft discard, timer expiry/extension/resume, guidance disclosure, substitutions before and after completed sets, and 390px/1280px layouts.
- Browser checks reported no horizontal overflow or JavaScript runtime errors.
- Browser automation is not yet committed to CI; CI continues to run the Node test suite.

## Deliberate boundaries

- Drafts remain local to the browser; there is no account or cloud sync.
- The v5 completed-history backup format remains unchanged.
- This phase does not automatically prescribe warm-up loads, working loads, or progression.
- Saved workout history editing and repeatable browser tests in CI remain separate follow-up work.
