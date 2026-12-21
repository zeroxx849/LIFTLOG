import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateWorkoutVolume, estimateOneRepMax, getExerciseBest, getExerciseHistory,
  getWeeklySummary, getPeriodSummary, comparePeriods, getVolumeTrend,
  getMonthlySummaries, getMuscleGroupSummary, getStrengthTrend,
  getExerciseNames, getExercisePersonalRecords
} from "../src/domain/training-metrics.js";

const DAY = 86400000;
const now = Date.UTC(2026, 5, 30, 12);
const workout = (id, performedAt, type, exercises) => ({ id, performedAt, type, exercises });
const set = (weight, reps, type = "working") => ({ weight, reps, type });
const sample = [
  workout("old", now - 16 * DAY, "Push", { "Incline dumbbell press": { sets: [set(20, 8), set(18, 8, "drop")] } }),
  workout("mid", now - 8 * DAY, "Chest + Triceps", { "Incline dumbbell press": { sets: [set(22, 8)] }, "Cable chest fly": { sets: [set(10, 12)] } }),
  workout("recent", now - 2 * DAY, "Back + Biceps", { "Neutral-grip lat pulldown": { sets: [set(35, 10)] }, "Mystery movement": { sets: [set(12, 12)] } })
];

test("calculates total volume from valid individual sets", () => {
  assert.equal(calculateWorkoutVolume(sample[0]), 304);
  assert.equal(calculateWorkoutVolume(null), 0);
});

test("keeps estimated one-rep max bounded to suitable rep ranges", () => {
  assert.equal(estimateOneRepMax(30, 5), 35);
  assert.equal(estimateOneRepMax(30, 11), null);
  assert.equal(estimateOneRepMax(0, 5), null);
});

test("exercise history is chronological regardless of input order", () => {
  const history = getExerciseHistory([...sample].reverse(), "Incline dumbbell press");
  assert.deepEqual(history.map((entry) => entry.workoutId), ["old", "mid"]);
  assert.equal(history[0].sets[1].weight, 18);
  assert.equal(history[0].totalVolume, 304);
});

test("exercise names are unique and sorted", () => {
  assert.deepEqual(getExerciseNames([...sample, sample[0]]), [
    "Cable chest fly", "Incline dumbbell press", "Mystery movement", "Neutral-grip lat pulldown"
  ]);
});

test("best estimated performance and personal records are calculated from logged sets", () => {
  const best = getExerciseBest(sample, "Incline dumbbell press");
  assert.equal(best.workoutId, "mid");
  const records = getExercisePersonalRecords(sample, "Incline dumbbell press");
  assert.equal(records.heaviest.weight, 22);
  assert.equal(records.mostReps.reps, 8);
  assert.ok(records.bestEstimate.value > 27);
});

test("weekly summary counts the new split names dynamically and excludes future workouts", () => {
  const workouts = [...sample, workout("future", now + 1, "Shoulders", { "Cable lateral raise": { sets: [set(5, 10)] } })];
  const summary = getWeeklySummary(workouts, now);
  assert.equal(summary.sessions, 1);
  assert.equal(summary.byType["Back + Biceps"], 1);
  assert.equal(summary.byType.Push, undefined);
  assert.equal(summary.totalSets, 2);
});

test("period summary returns session, volume, set and per-session measures", () => {
  const summary = getPeriodSummary(sample, now, 7);
  assert.equal(summary.sessions, 1);
  assert.equal(summary.totalVolume, 494);
  assert.equal(summary.totalSets, 2);
  assert.equal(summary.averageVolumePerSession, 494);
});

test("period comparison uses adjacent non-overlapping windows", () => {
  const boundary = now - 7 * DAY;
  const workouts = [
    workout("previous", boundary - 1, "Push", { Press: { sets: [set(10, 10)] } }),
    workout("boundary", boundary, "Push", { Press: { sets: [set(20, 10)] } }),
    workout("current", now - 1, "Shoulders", { Press: { sets: [set(30, 10)] } })
  ];
  const comparison = comparePeriods(workouts, now, 7);
  assert.equal(comparison.current.sessions, 2);
  assert.equal(comparison.previous.sessions, 1);
  assert.equal(comparison.totalVolume.difference, 400);
});

test("volume trend returns chronological weekly buckets", () => {
  const trend = getVolumeTrend(sample, { endAt: now, weeks: 4 });
  assert.equal(trend.length, 4);
  assert.ok(trend[0].endAt < trend[3].endAt);
  assert.equal(trend.at(-1).sessions, 1);
  assert.equal(trend.at(-1).volume, 494);
});

test("monthly summaries aggregate by calendar month", () => {
  const start = Date.UTC(2026, 4, 1);
  const entries = [
    workout("may", Date.UTC(2026, 4, 15), "Push", { Press: { sets: [set(10, 10)] } }),
    workout("jun", Date.UTC(2026, 5, 15), "Pull", { Press: { sets: [set(20, 10)] } })
  ];
  const months = getMonthlySummaries(entries, { endAt: Date.UTC(2026, 5, 30), months: 2 });
  assert.deepEqual(months.map((entry) => entry.sessions), [1, 1]);
  assert.deepEqual(months.map((entry) => entry.volume), [100, 200]);
  assert.equal(start < months[0].startAt, false);
});

test("muscle group summaries map known movements and isolate unclassified exercises", () => {
  const groups = getMuscleGroupSummary(sample, { endAt: now, days: 30 });
  assert.ok(groups.some((entry) => entry.group === "Chest" && entry.sets === 4));
  assert.ok(groups.some((entry) => entry.group === "Unclassified" && entry.exercises.includes("Mystery movement")));
});

test("strength trend only includes suitable estimated sets", () => {
  const trend = getStrengthTrend(sample, "Incline dumbbell press");
  assert.equal(trend.length, 2);
  assert.ok(trend[1].estimatedOneRepMax > trend[0].estimatedOneRepMax);
});
