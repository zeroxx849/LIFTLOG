import { createEmptyStore } from "../domain/schema.js";
import { migrateLegacyData } from "../domain/migrate-legacy.js";
import { validateStore } from "../domain/validate-store.js";

export const CURRENT_STORAGE_KEY = "liftlog-v4";
export const LEGACY_STORAGE_KEY = "liftlog-v3";

function parseJson(raw, label) {
  try {
    return { value: JSON.parse(raw), error: null };
  } catch {
    return { value: null, error: `${label} contains invalid JSON.` };
  }
}

export function createBrowserStore(storage = globalThis.localStorage) {
  if (!storage) throw new Error("Browser storage is unavailable.");

  function save(data) {
    const validation = validateStore(data);
    if (!validation.valid) {
      return { ok: false, error: "Data validation failed.", details: validation.errors };
    }

    try {
      storage.setItem(CURRENT_STORAGE_KEY, JSON.stringify(data));
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Storage write failed." };
    }
  }

  function load() {
    let currentRaw;
    try {
      currentRaw = storage.getItem(CURRENT_STORAGE_KEY);
    } catch (error) {
      return { ok: false, data: null, error: error instanceof Error ? error.message : "Storage read failed." };
    }

    if (currentRaw !== null) {
      const parsed = parseJson(currentRaw, "Current LIFTLOG data");
      if (parsed.error) return { ok: false, data: null, error: parsed.error };

      const validation = validateStore(parsed.value);
      if (!validation.valid) {
        return { ok: false, data: null, error: "Current LIFTLOG data failed validation.", details: validation.errors };
      }
      return { ok: true, data: parsed.value, migrated: false, report: null };
    }

    let legacyRaw;
    try {
      legacyRaw = storage.getItem(LEGACY_STORAGE_KEY);
    } catch (error) {
      return { ok: false, data: null, error: error instanceof Error ? error.message : "Legacy data read failed." };
    }

    if (legacyRaw === null) {
      return { ok: true, data: createEmptyStore(), migrated: false, report: null };
    }

    const migration = migrateLegacyData(legacyRaw);
    const validation = validateStore(migration.data);
    if (!validation.valid) {
      return { ok: false, data: null, error: "Legacy data could not be migrated safely.", details: validation.errors };
    }

    const saved = save(migration.data);
    if (!saved.ok) {
      return { ok: false, data: null, error: "Migration succeeded in memory but could not be saved.", details: saved.details ?? [saved.error] };
    }

    // The original liftlog-v3 key is deliberately retained as a rollback/backup source.
    return { ok: true, data: migration.data, migrated: migration.report.migrated, report: migration.report };
  }

  function restore(rawBackup) {
    const parsed = parseJson(rawBackup, "Backup");
    if (parsed.error) return { ok: false, error: parsed.error };

    const candidate = parsed.value?.schemaVersion
      ? parsed.value
      : migrateLegacyData(parsed.value).data;

    const validation = validateStore(candidate);
    if (!validation.valid) {
      return { ok: false, error: "Backup failed validation.", details: validation.errors };
    }

    const saved = save(candidate);
    return saved.ok
      ? { ok: true, data: candidate }
      : { ok: false, error: saved.error, details: saved.details };
  }

  function exportBackup() {
    const loaded = load();
    if (!loaded.ok) return loaded;
    return { ok: true, json: JSON.stringify(loaded.data, null, 2) };
  }

  return { load, save, restore, exportBackup };
}
