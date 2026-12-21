/** Upgrade v4 exercise-wide load/reps arrays to v5 per-set records. */
export function migrateV4ToV5(input) {
  if (!input || typeof input !== "object" || Array.isArray(input) || input.schemaVersion !== 4 || !Array.isArray(input.workouts))
    return { ok: false, error: "This is not a recognised LIFTLOG v4 store." };
  const warnings = [], workouts = [];
  input.workouts.forEach((workout, index) => {
    if (!workout || typeof workout !== "object" || !workout.exercises || typeof workout.exercises !== "object") {
      warnings.push("Workout " + (index + 1) + " was skipped because its structure is invalid."); return;
    }
    const exercises = {};
    for (const [name, old] of Object.entries(workout.exercises)) {
      if (!old || typeof old !== "object" || !Number.isFinite(old.weight) || old.weight < 0 || !Array.isArray(old.reps)) {
        warnings.push("Workout " + (index + 1) + ": " + name + " was skipped because its exercise data is invalid."); continue;
      }
      const sets = old.reps.filter(reps => Number.isInteger(reps) && reps > 0).map(reps => ({ weight: old.weight, reps, type: "working" }));
      if (sets.length) exercises[name] = { sets, notes: "" };
    }
    if (Object.keys(exercises).length) workouts.push({ ...workout, exercises });
    else warnings.push("Workout " + (index + 1) + " was skipped because no valid sets remained.");
  });
  return { ok: true, data: { schemaVersion: 5,
    preferences: { restSeconds: Number.isInteger(input.preferences?.restSeconds) ? input.preferences.restSeconds : 90 },
    workouts, bodyweightEntries: Array.isArray(input.bodyweightEntries) ? input.bodyweightEntries : [] },
    report: { from: 4, to: 5, workoutsKept: workouts.length, warnings } };
}
