import test from "node:test";
import assert from "node:assert/strict";
import { WORKOUT_PLAN, RECOVERY_DAYS, createPlannedExercises } from "../src/features/workouts/program.js";

test("defines the PPLUL schedule on the agreed training days", () => {
  assert.deepEqual(Object.keys(WORKOUT_PLAN), ["Push", "Pull", "Legs", "Upper", "Lower"]);
  assert.deepEqual(Object.values(WORKOUT_PLAN).map((plan) => plan.day), ["Sunday", "Monday", "Tuesday", "Thursday", "Friday"]);
  assert.deepEqual(RECOVERY_DAYS, ["Wednesday", "Saturday"]);
});

test("keeps planned volume deliberately conservative and every exercise has a target and timer", () => {
  for (const plan of Object.values(WORKOUT_PLAN)) {
    assert.ok(plan.exercises.length >= 3 && plan.exercises.length <= 5);
    for (const exercise of plan.exercises) {
      assert.ok(exercise.sets >= 1 && exercise.sets <= 2);
      assert.ok(exercise.reps);
      assert.ok(exercise.restSeconds >= 60 && exercise.restSeconds <= 180);
    }
  }
});

test("uses the user's selected movements and omits rejected options", () => {
  const names = Object.values(WORKOUT_PLAN).flatMap((plan) => plan.exercises.map((exercise) => exercise.name));
  assert.ok(names.includes("Smith machine squat"));
  assert.ok(names.includes("Forearm plank"));
  assert.ok(names.includes("Dumbbell glute bridge"));
  assert.ok(!names.includes("Hack squat"));
  assert.ok(!names.includes("Hip thrust"));
  assert.ok(!names.includes("Dead bug"));
  assert.ok(!names.includes("Pallof press"));
});

test("provides a second weekly exposure for chest, back, shoulders, arms and legs", () => {
  const sessions = Object.values(WORKOUT_PLAN);
  const count = (name) => sessions.reduce((total, plan) => total + plan.exercises.filter((exercise) => exercise.name === name).length, 0);
  assert.ok(count("Machine chest press") >= 2);
  assert.ok(count("Chest-supported row") >= 2);
  assert.ok(count("Cable lateral raise") >= 1);
  assert.ok(count("Smith machine squat") >= 1);
  assert.ok(count("Seated leg curl") >= 1);
});

test("seeds each planned set from the matching exercise's previous performance", () => {
  const exercises = createPlannedExercises("Push", {
    "Incline dumbbell press": { sets: [{ weight: 12, reps: 10 }, { weight: 12, reps: 9 }] }
  });
  assert.equal(exercises[0].sets[0].weight, 12);
  assert.equal(exercises[0].sets[1].reps, 9);
  assert.equal(exercises[0].repRange, "8–12");
  assert.equal(exercises[0].restSeconds, 120);
  assert.equal(exercises[1].sets[0].weight, 0);
});

test("rejects an unknown workout plan", () => {
  assert.throws(() => createPlannedExercises("Full Body"), /Unknown workout plan/);
});
