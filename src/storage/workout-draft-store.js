const STORAGE_KEY = "liftlog-drafts-v1";
const SET_TYPES = new Set(["working", "warmup", "drop", "failure"]);

function validDraft(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  if (typeof value.id !== "string" || !value.id || value.id.length > 160 ||
      typeof value.type !== "string" || !value.type || value.type.length > 100 ||
      !["Good", "Average", "Low"].includes(value.energy) ||
      typeof value.notes !== "string" || value.notes.length > 5000 ||
      !Number.isFinite(value.performedAt) || !Array.isArray(value.exercises) ||
      value.exercises.length > 60) return false;
  return value.exercises.every((exercise) =>
    exercise && typeof exercise.name === "string" && exercise.name.trim() && exercise.name.length <= 80 &&
    typeof (exercise.notes ?? "") === "string" && (exercise.notes ?? "").length <= 2000 &&
    Array.isArray(exercise.sets) &&
    exercise.sets.length >= 1 && exercise.sets.length <= 20 &&
    exercise.sets.every((set) => set && Number.isFinite(set.weight) && set.weight >= 0 &&
      (set.reps === null || (Number.isInteger(set.reps) && set.reps >= 0)) &&
      SET_TYPES.has(set.type) && typeof set.completed === "boolean" &&
      (!set.completed || (Number.isInteger(set.reps) && set.reps > 0)))
  );
}

function safeCopy(draft) {
  return {
    id: draft.id, performedAt: draft.performedAt, type: draft.type,
    energy: draft.energy, notes: draft.notes,
    exercises: draft.exercises.map((exercise) => ({
      name: exercise.name, notes: exercise.notes ?? "",
      repRange: typeof exercise.repRange === "string" ? exercise.repRange : "",
      restSeconds: Number.isInteger(exercise.restSeconds) ? exercise.restSeconds : 90,
      sets: exercise.sets.map((set) => ({
        weight: set.weight, reps: set.reps, type: set.type, completed: set.completed
      }))
    }))
  };
}

export function createWorkoutDraftStore(storage = globalThis.localStorage) {
  if (!storage) throw new Error("Browser storage is unavailable.");
  function read() {
    let raw;
    try { raw = storage.getItem(STORAGE_KEY); }
    catch (error) { return { ok: false, drafts: {}, error: error.message || "Draft storage could not be read." }; }
    if (raw === null) return { ok: true, drafts: {} };
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch { return { ok: false, drafts: {}, error: "Saved workout drafts contain invalid JSON." }; }
    if (!parsed || parsed.version !== 1 || !parsed.drafts ||
        typeof parsed.drafts !== "object" || Array.isArray(parsed.drafts)) {
      return { ok: false, drafts: {}, error: "Saved workout drafts have an unsupported format." };
    }
    const drafts = {};
    for (const [type, draft] of Object.entries(parsed.drafts)) {
      if (validDraft(draft) && draft.type === type) drafts[type] = safeCopy(draft);
    }
    return { ok: true, drafts };
  }
  function write(drafts) {
    try { storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, drafts })); return { ok: true }; }
    catch (error) { return { ok: false, error: error instanceof Error ? error.message : "Draft storage write failed." }; }
  }
  function loadAll() { return read(); }
  function save(draft) {
    if (!validDraft(draft)) return { ok: false, error: "Workout draft failed validation." };
    const loaded = read();
    if (!loaded.ok) return loaded;
    loaded.drafts[draft.type] = safeCopy(draft);
    return write(loaded.drafts);
  }
  function remove(type) {
    const loaded = read();
    if (!loaded.ok) return loaded;
    delete loaded.drafts[type];
    return write(loaded.drafts);
  }
  return { loadAll, save, remove };
}
export { STORAGE_KEY as WORKOUT_DRAFT_STORAGE_KEY };
