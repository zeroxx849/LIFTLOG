import test from "node:test";
import assert from "node:assert/strict";
import { EXERCISE_GUIDANCE, getExerciseGuidance } from "../src/features/workouts/exercise-guidance.js";
import { WORKOUT_PLAN } from "../src/features/workouts/program.js";

test("every planned exercise has specific setup, technique cues, and a safety note", () => {
  for (const plan of Object.values(WORKOUT_PLAN)) {
    for (const exercise of plan.exercises) {
      const guidance = getExerciseGuidance(exercise.name);
      assert.ok(guidance.setup.length > 0, exercise.name);
      assert.ok(guidance.cues.length >= 2, exercise.name);
      assert.ok(guidance.watch.length > 0, exercise.name);
      assert.ok(EXERCISE_GUIDANCE[exercise.name], exercise.name + " must have specific guidance");
    }
  }
});

test("unknown exercises receive neutral generic guidance", () => {
  const guidance = getExerciseGuidance("Unknown custom movement");
  assert.match(guidance.setup, /stable setup/);
  assert.match(guidance.watch, /qualified gym instructor/);
});
