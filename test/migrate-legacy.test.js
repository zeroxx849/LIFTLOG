import test from "node:test";
import assert from "node:assert/strict";
import { migrateLegacyData } from "../src/domain/migrate-legacy.js";
import { CURRENT_SCHEMA_VERSION, createEmptyStore } from "../src/domain/schema.js";

const legacyFixture = () => ({
  rest: 120,
  log: [{
    id: 42,
    t: 1700000000000,
    type: "Push",
    energy: "Good",
    ex: {
      "Incline dumbbell press": { w: 20, r: [8, 8, 7] }
    },
    note: "Controlled reps"
  }],
  bodyweight: [{ t: 1700000000001, kg: 65.4 }]
});

test("migrates existing LIFTLOG workout and body-weight records", () => {
  const { data, report } = migrateLegacyData(legacyFixture());

  assert.equal(data.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(data.preferences.restSeconds, 120);
  assert.equal(data.workouts.length, 1);
  assert.equal(data.workouts[0].id, "42");
  assert.equal(data.workouts[0].exercises["Incline dumbbell press"].weight, 20);
  assert.deepEqual(data.workouts[0].exercises["Incline dumbbell press"].reps, [8, 8, 7]);
  assert.equal(data.workouts[0].notes, "Controlled reps");
  assert.equal(data.bodyweightEntries[0].kilograms, 65.4);
  assert.equal(report.migrated, true);
  assert.equal(report.warnings.length, 0);
});

test("accepts the raw JSON string from the old localStorage key", () => {
  const { data } = migrateLegacyData(JSON.stringify(legacyFixture()));
  assert.equal(data.workouts.length, 1);
});

test("skips invalid records and reports why", () => {
  const { data, report } = migrateLegacyData({
    rest: 9999,
    log: [
      { t: -1, type: "Push", ex: {} },
      { t: 1700000000000, type: "Unknown", ex: {} },
      { t: 1700000000001, type: "Pull", ex: { Row: { w: 30, r: [8, "bad", -2] } } }
    ],
    bodyweight: [{ t: 1, kg: -5 }]
  });

  assert.equal(data.preferences.restSeconds, 90);
  assert.equal(data.workouts.length, 1);
  assert.deepEqual(data.workouts[0].exercises.Row.reps, [8]);
  assert.equal(data.bodyweightEntries.length, 0);
  assert.equal(report.warnings.length, 3);
});

test("assigns unique IDs when legacy records contain duplicates", () => {
  const source = legacyFixture();
  source.log.push({ ...source.log[0] });
  const { data, report } = migrateLegacyData(source);
  assert.equal(data.workouts.length, 2);
  assert.notEqual(data.workouts[0].id, data.workouts[1].id);
  assert.ok(report.warnings.some((warning) => warning.includes("duplicate ID")));
});

test("does not coerce null or boolean values into valid numbers", () => {
  const source = legacyFixture();
  source.log[0].ex["Incline dumbbell press"].r = [8, null, false];
  const { data } = migrateLegacyData(source);
  assert.deepEqual(data.workouts[0].exercises["Incline dumbbell press"].reps, [8]);
});

test("returns an empty store for malformed JSON", () => {
  const { data, report } = migrateLegacyData("{broken");
  assert.deepEqual(data, createEmptyStore());
  assert.equal(report.migrated, false);
  assert.match(report.warnings[0], /valid JSON/);
});

test("does not migrate an already-current store again", () => {
  const current = createEmptyStore();
  const { data, report } = migrateLegacyData(current);
  assert.deepEqual(data, current);
  assert.equal(report.alreadyCurrent, true);
});
