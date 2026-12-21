import test from "node:test";
import assert from "node:assert/strict";
import { createWorkoutDraftStore, WORKOUT_DRAFT_STORAGE_KEY } from "../src/storage/workout-draft-store.js";
import { createWorkoutSession, updateSetReps, setSetCompleted } from "../src/features/workouts/session.js";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), values };
}
function draft(type = "Chest + Triceps") {
  let session = createWorkoutSession({ type, exercises: [{ name: "Press", sets: 2 }] });
  session = updateSetReps(session, "Press", 0, 8);
  session = setSetCompleted(session, "Press", 0);
  return session;
}

test("persists and restores incomplete sessions including completed in-progress sets", () => {
  const storage = memoryStorage();
  const first = createWorkoutDraftStore(storage);
  assert.equal(first.save(draft()).ok, true);
  const restored = createWorkoutDraftStore(storage).loadAll();
  assert.equal(restored.ok, true);
  assert.equal(restored.drafts["Chest + Triceps"].exercises[0].sets[0].reps, 8);
  assert.equal(restored.drafts["Chest + Triceps"].exercises[0].sets[0].completed, true);
});

test("keeps drafts for separate workout types and removes only the requested type", () => {
  const storage = memoryStorage(), store = createWorkoutDraftStore(storage);
  store.save(draft("Chest + Triceps"));
  store.save(draft("Back + Biceps"));
  store.remove("Chest + Triceps");
  assert.deepEqual(Object.keys(store.loadAll().drafts), ["Back + Biceps"]);
});

test("ignores malformed individual drafts without failing other valid drafts", () => {
  const storage = memoryStorage(), store = createWorkoutDraftStore(storage);
  store.save(draft());
  const raw = JSON.parse(storage.values.get(WORKOUT_DRAFT_STORAGE_KEY));
  raw.drafts.Broken = { type: "Broken", exercises: [{ sets: [{ weight: -1 }] }] };
  storage.setItem(WORKOUT_DRAFT_STORAGE_KEY, JSON.stringify(raw));
  assert.deepEqual(Object.keys(store.loadAll().drafts), ["Chest + Triceps"]);
});

test("reports corrupt draft storage and write failures", () => {
  const corrupt = memoryStorage({ [WORKOUT_DRAFT_STORAGE_KEY]: "{" });
  assert.equal(createWorkoutDraftStore(corrupt).loadAll().ok, false);
  const blocked = { getItem: () => null, setItem: () => { throw new Error("quota exceeded"); } };
  assert.match(createWorkoutDraftStore(blocked).save(draft()).error, /quota exceeded/);
});

test("rejects invalid draft set values", () => {
  const store = createWorkoutDraftStore(memoryStorage());
  const invalid = draft();
  invalid.exercises[0].sets[0].weight = -3;
  assert.equal(store.save(invalid).ok, false);
});
