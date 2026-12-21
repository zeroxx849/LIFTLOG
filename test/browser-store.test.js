import test from "node:test";
import assert from "node:assert/strict";
import { createBrowserStore, CURRENT_STORAGE_KEY, LEGACY_STORAGE_KEY } from "../src/storage/browser-store.js";
import { createEmptyStore } from "../src/domain/schema.js";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    values
  };
}

test("migrates legacy records into v4 and retains the old key", () => {
  const legacy = {
    rest: 60,
    log: [{
      id: 1, t: 1700000000000, type: "Legs", energy: "Average",
      ex: { Squat: { w: 40, r: [8, 8, 8] } }, note: ""
    }],
    bodyweight: []
  };
  const storage = memoryStorage({ [LEGACY_STORAGE_KEY]: JSON.stringify(legacy) });
  const store = createBrowserStore(storage);
  const result = store.load();

  assert.equal(result.ok, true);
  assert.equal(result.migrated, true);
  assert.equal(result.data.workouts.length, 1);
  assert.ok(storage.getItem(CURRENT_STORAGE_KEY));
  assert.ok(storage.getItem(LEGACY_STORAGE_KEY));
});

test("does not overwrite invalid current data with an empty store", () => {
  const storage = memoryStorage({ [CURRENT_STORAGE_KEY]: "{invalid" });
  const result = createBrowserStore(storage).load();

  assert.equal(result.ok, false);
  assert.equal(storage.getItem(CURRENT_STORAGE_KEY), "{invalid");
});

test("reports storage write failures instead of claiming success", () => {
  const storage = {
    getItem() { return null; },
    setItem() { throw new Error("quota exceeded"); }
  };
  const result = createBrowserStore(storage).save(createEmptyStore());

  assert.equal(result.ok, false);
  assert.match(result.error, /quota exceeded/);
});

test("restores only validated backups", () => {
  const storage = memoryStorage();
  const store = createBrowserStore(storage);
  const valid = createEmptyStore();

  assert.equal(store.restore(JSON.stringify(valid)).ok, true);
  assert.equal(store.restore(JSON.stringify({ schemaVersion: 4, workouts: "bad" })).ok, false);
});

test("exports a validated v4 backup", () => {
  const storage = memoryStorage();
  const store = createBrowserStore(storage);
  store.save(createEmptyStore());
  const result = store.exportBackup();

  assert.equal(result.ok, true);
  assert.equal(JSON.parse(result.json).schemaVersion, 4);
});
