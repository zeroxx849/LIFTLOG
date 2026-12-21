import test from "node:test";
import assert from "node:assert/strict";
import {
  createWorkoutSession, updateSessionDetails, addExercise, updateExerciseWeight,
  updateSetReps, setSetCompleted, addSet, removeSet, buildWorkoutRecord
} from "../src/features/workouts/session.js";

test("session edits preserve the draft when workout details change", () => {
  let session = createWorkoutSession({ id: "s1", exercises: [{ name: "Squat", sets: 2 }] });
  session = updateSetReps(session, "Squat", 0, 8);
  session = updateSessionDetails(session, { type: "Legs", energy: "Low" });
  assert.equal(session.type, "Legs");
  assert.equal(session.energy, "Low");
  assert.equal(session.exercises[0].sets[0].reps, 8);
});

test("only completed sets are included in the saved workout", () => {
  let session = createWorkoutSession({ id: "s2", exercises: [{ name: "Squat", weight: 40, sets: 2 }] });
  session = updateSetReps(session, "Squat", 0, 8);
  session = setSetCompleted(session, "Squat", 0);
  session = updateSetReps(session, "Squat", 1, 7);
  const result = buildWorkoutRecord(session);
  assert.equal(result.ok, true);
  assert.deepEqual(result.workout.exercises.Squat.reps, [8]);
});

test("a set cannot be completed without valid reps", () => {
  const session = createWorkoutSession({ exercises: [{ name: "Press", sets: 1 }] });
  assert.throws(() => setSetCompleted(session, "Press", 0), /positive rep count/);
});

test("supports adding and removing sets without mutating the original", () => {
  const original = createWorkoutSession({ exercises: [{ name: "Row", sets: 1 }] });
  const expanded = addSet(original, "Row");
  assert.equal(original.exercises[0].sets.length, 1);
  assert.equal(expanded.exercises[0].sets.length, 2);
  const reduced = removeSet(expanded, "Row", 1);
  assert.equal(reduced.exercises[0].sets.length, 1);
});

test("exercise weight and custom exercises are validated", () => {
  let session = createWorkoutSession();
  session = addExercise(session, { name: "Cable row", sets: 2 });
  session = updateExerciseWeight(session, "Cable row", 25);
  assert.equal(session.exercises[0].weight, 25);
  assert.throws(() => addExercise(session, { name: " cable row " }), /already exists/);
  assert.throws(() => updateExerciseWeight(session, "Cable row", -1), /zero or greater/);
});

test("unfinished sessions cannot be saved as workouts", () => {
  const session = createWorkoutSession({ exercises: [{ name: "Squat", sets: 2 }] });
  assert.equal(buildWorkoutRecord(session).ok, false);
});
