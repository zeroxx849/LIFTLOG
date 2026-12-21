import { CURRENT_SCHEMA_VERSION, createEmptyStore, isCurrentStore } from "./schema.js";

const WORKOUT_TYPES = new Set(["Push", "Pull", "Legs"]);
const ENERGY_LEVELS = new Set(["Good", "Average", "Low"]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function toFiniteNumber(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function migrateWorkout(workout, index, warnings) {
  if (!isRecord(workout)) {
    warnings.push(`Workout ${index + 1} was skipped because it is not an object.`);
    return null;
  }

  const timestamp = toFiniteNumber(workout.t);
  if (timestamp === null || timestamp <= 0) {
    warnings.push(`Workout ${index + 1} was skipped because its timestamp is invalid.`);
    return null;
  }

  if (!WORKOUT_TYPES.has(workout.type)) {
    warnings.push(`Workout ${index + 1} was skipped because its workout type is unknown.`);
    return null;
  }

  const sourceExercises = isRecord(workout.ex) ? workout.ex : {};
  const exercises = {};

  for (const [rawName, rawExercise] of Object.entries(sourceExercises)) {
    const name = rawName.trim().slice(0, 100);
    if (!name || !isRecord(rawExercise) || !Array.isArray(rawExercise.r)) continue;

    const weight = toFiniteNumber(rawExercise.w);
    if (weight === null || weight < 0) continue;

    const reps = rawExercise.r
      .map(toFiniteNumber)
      .filter((rep) => rep !== null && Number.isInteger(rep) && rep >= 0);

    if (reps.length === 0) continue;
    exercises[name] = { weight, reps };
  }

  if (Object.keys(exercises).length === 0) {
    warnings.push(`Workout ${index + 1} was skipped because it has no valid exercise records.`);
    return null;
  }

  const id = workout.id === undefined || workout.id === null
    ? `legacy-${timestamp}-${index}`
    : String(workout.id);

  return {
    id,
    performedAt: timestamp,
    type: workout.type,
    energy: ENERGY_LEVELS.has(workout.energy) ? workout.energy : "Average",
    exercises,
    notes: typeof workout.note === "string" ? workout.note : ""
  };
}

function migrateBodyweight(entry, index, warnings) {
  if (!isRecord(entry)) {
    warnings.push(`Body-weight entry ${index + 1} was skipped because it is not an object.`);
    return null;
  }

  const timestamp = toFiniteNumber(entry.t);
  const kilograms = toFiniteNumber(entry.kg);
  if (timestamp === null || timestamp <= 0 || kilograms === null || kilograms <= 0) {
    warnings.push(`Body-weight entry ${index + 1} was skipped because its values are invalid.`);
    return null;
  }

  return { recordedAt: timestamp, kilograms };
}

/**
 * Converts the original liftlog-v3 localStorage object into the v4 domain model.
 * Accepts either an already-parsed object or the raw JSON string stored by the app.
 * Invalid records are skipped with a report; valid history is retained.
 */
export function migrateLegacyData(input) {
  let legacy = input;

  if (typeof input === "string") {
    try {
      legacy = JSON.parse(input);
    } catch {
      return {
        data: createEmptyStore(),
        report: { migrated: false, workoutsKept: 0, bodyweightEntriesKept: 0, warnings: ["The backup is not valid JSON."] }
      };
    }
  }

  if (isCurrentStore(legacy)) {
    return {
      data: structuredClone(legacy),
      report: {
        migrated: false,
        alreadyCurrent: true,
        workoutsKept: legacy.workouts.length,
        bodyweightEntriesKept: legacy.bodyweightEntries.length,
        warnings: []
      }
    };
  }

  if (!isRecord(legacy) || !Array.isArray(legacy.log)) {
    return {
      data: createEmptyStore(),
      report: { migrated: false, workoutsKept: 0, bodyweightEntriesKept: 0, warnings: ["No recognised LIFTLOG workout history was found."] }
    };
  }

  const warnings = [];
  const workouts = legacy.log
    .map((workout, index) => migrateWorkout(workout, index, warnings))
    .filter(Boolean);

  const seenIds = new Set();
  workouts.forEach((workout, index) => {
    if (seenIds.has(workout.id)) {
      const originalId = workout.id;
      let suffix = 2;
      while (seenIds.has(`${originalId}-${suffix}`)) suffix += 1;
      workout.id = `${originalId}-${suffix}`;
      warnings.push(`Workout ${index + 1} had a duplicate ID; a unique migration ID was assigned.`);
    }
    seenIds.add(workout.id);
  });

  const bodyweightEntries = (Array.isArray(legacy.bodyweight) ? legacy.bodyweight : [])
    .map((entry, index) => migrateBodyweight(entry, index, warnings))
    .filter(Boolean);

  const restSeconds = toFiniteNumber(legacy.rest);
  const data = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    preferences: {
      restSeconds: restSeconds !== null && restSeconds >= 15 && restSeconds <= 600
        ? Math.round(restSeconds)
        : 90
    },
    workouts,
    bodyweightEntries
  };

  return {
    data,
    report: {
      migrated: true,
      from: "liftlog-v3",
      to: `liftlog-v${CURRENT_SCHEMA_VERSION}`,
      workoutsKept: workouts.length,
      bodyweightEntriesKept: bodyweightEntries.length,
      warnings
    }
  };
}
