import test from "node:test";
import assert from "node:assert/strict";
import { EXERCISE_SUBSTITUTIONS } from "../src/features/workouts/exercise-substitutions.js";
import { WORKOUT_PLAN } from "../src/features/workouts/program.js";
import { createWorkoutSession, updateSetReps, setSetCompleted, substituteExercise } from "../src/features/workouts/session.js";

test("each planned exercise has at least two alternatives without rejected movements", () => {
  for (const plan of Object.values(WORKOUT_PLAN)) {
    for (const exercise of plan.exercises) {
      assert.ok(EXERCISE_SUBSTITUTIONS[exercise.name]?.length >= 2, exercise.name);
    }
  }
  const all = Object.values(EXERCISE_SUBSTITUTIONS).flat().map((item) => item.name.toLowerCase());
  for (const rejected of ["hack squat", "hip thrust", "dead bug", "pallof press"]) {
    assert.equal(all.includes(rejected), false);
  }
});

test("replaces an untouched exercise and keeps its position and set count", () => {
  const session = createWorkoutSession({ exercises: [{ name: "Press", sets: 2 }] });
  const next = substituteExercise(session, "Press", {
    name: "Machine press", repRange: "8–12", restSeconds: 120,
    sets: [{ weight: 15, reps: 10 }]
  });
  assert.equal(next.exercises.length, 1);
  assert.equal(next.exercises[0].name, "Machine press");
  assert.equal(next.exercises[0].sets.length, 2);
  assert.equal(next.exercises[0].sets[0].weight, 15);
  assert.equal(next.exercises[0].sets[0].reps, 10);
});

test("preserves an exercise with completed sets and appends the replacement", () => {
  let session = createWorkoutSession({ exercises: [{ name: "Press", sets: 2 }] });
  session = updateSetReps(session, "Press", 0, 8);
  session = setSetCompleted(session, "Press", 0);
  const next = substituteExercise(session, "Press", { name: "Machine press", repRange: "8–12", restSeconds: 120 });
  assert.equal(next.exercises.length, 2);
  assert.equal(next.exercises[0].name, "Press");
  assert.equal(next.exercises[0].sets[0].completed, true);
  assert.equal(next.exercises[1].name, "Machine press");
});

test("rejects duplicate replacement names", () => {
  const session = createWorkoutSession({ exercises: [{ name: "Press", sets: 2 }, { name: "Row", sets: 2 }] });
  assert.throws(() => substituteExercise(session, "Press", { name: "Row" }), /already in this session/);
});
