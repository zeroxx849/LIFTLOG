import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateWorkoutVolume,
  estimateOneRepMax,
  getExerciseBest,
  getExerciseHistory,
  getWeeklySummary
} from "../src/domain/training-metrics.js";

const workouts = [
  {
    id: "a", performedAt: 1_700_000_000_000, type: "Push",
    exercises: { Press: { weight: 20, reps: [8, 8, 7] } }
  },
  {
    id: "b", performedAt: 1_700_000_100_000, type: "Push",
    exercises: { Press: { weight: 22, reps: [8, 8] } }
  }
];

test("calculates volume from load multiplied by completed repetitions", () => {
  assert.equal(calculateWorkoutVolume(workouts[0]), 460);
});

test("returns a bounded Epley estimate for ordinary rep ranges", () => {
  assert.equal(estimateOneRepMax(30, 5), 35);
  assert.equal(estimateOneRepMax(30, 0), null);
  assert.equal(estimateOneRepMax(30, 11), null);
});

test("returns exercise history in chronological order", () => {
  const history = getExerciseHistory([...workouts].reverse(), "Press");
  assert.deepEqual(history.map((entry) => entry.workoutId), ["a", "b"]);
});

test("finds the best estimated performance for an exercise", () => {
  const best = getExerciseBest(workouts, "Press");
  assert.equal(best.workoutId, "b");
});

test("summarises the previous seven days without counting future sessions", () => {
  const now = 1_700_000_200_000;
  const summary = getWeeklySummary([
    ...workouts,
    {
      id: "future", performedAt: now + 1, type: "Legs",
      exercises: { Squat: { weight: 40, reps: [5] } }
    }
  ], now);

  assert.equal(summary.sessions, 2);
  assert.equal(summary.byType.Push, 2);
  assert.equal(summary.byType.Legs, 0);
  assert.equal(summary.totalVolume, 460 + 352);
});
