import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyStore } from "../src/domain/schema.js";
import { validateStore } from "../src/domain/validate-store.js";

test("accepts a valid empty v4 store", () => {
  assert.deepEqual(validateStore(createEmptyStore()), { valid: true, errors: [] });
});

test("rejects unsupported schema versions and invalid preferences", () => {
  const data = createEmptyStore();
  data.schemaVersion = 3;
  data.preferences.restSeconds = 9999;
  const result = validateStore(data);
  assert.equal(result.valid, false);
  assert.equal(result.errors.length, 2);
});

test("rejects invalid workout records and duplicate IDs", () => {
  const data = createEmptyStore();
  const workout = {
    id: "same",
    performedAt: 1700000000000,
    type: "Push",
    energy: "Good",
    exercises: { Row: { weight: 20, reps: [8, 8] } },
    notes: ""
  };
  data.workouts = [workout, { ...workout }];
  const result = validateStore(data);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("duplicate ID")));
});

test("rejects non-finite or negative exercise values", () => {
  const data = createEmptyStore();
  data.workouts = [{
    id: "w1",
    performedAt: 1700000000000,
    type: "Pull",
    energy: "Average",
    exercises: { Row: { weight: -1, reps: [8, 2.5] } },
    notes: ""
  }];
  const result = validateStore(data);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("invalid weight")));
  assert.ok(result.errors.some((error) => error.includes("invalid repetitions")));
});
