import { CURRENT_SCHEMA_VERSION } from "./schema.js";

const WORKOUT_TYPES = new Set(["Push", "Pull", "Legs"]);
const ENERGY_LEVELS = new Set(["Good", "Average", "Low"]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isPositiveTimestamp(value) {
  return Number.isFinite(value) && value > 0;
}

export function validateStore(value) {
  const errors = [];

  if (!isRecord(value)) {
    return { valid: false, errors: ["Store must be an object."] };
  }

  if (value.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    errors.push(`Unsupported schema version. Expected ${CURRENT_SCHEMA_VERSION}.`);
  }

  if (!isRecord(value.preferences)) {
    errors.push("Preferences must be an object.");
  } else if (
    !Number.isInteger(value.preferences.restSeconds) ||
    value.preferences.restSeconds < 15 ||
    value.preferences.restSeconds > 600
  ) {
    errors.push("Rest duration must be an integer between 15 and 600 seconds.");
  }

  if (!Array.isArray(value.workouts)) {
    errors.push("Workouts must be an array.");
  } else {
    const ids = new Set();
    value.workouts.forEach((workout, index) => {
      const prefix = `Workout ${index + 1}`;
      if (!isRecord(workout)) {
        errors.push(`${prefix} must be an object.`);
        return;
      }

      if (typeof workout.id !== "string" || workout.id.length === 0) {
        errors.push(`${prefix} has an invalid ID.`);
      } else if (ids.has(workout.id)) {
        errors.push(`${prefix} has a duplicate ID.`);
      } else {
        ids.add(workout.id);
      }

      if (!isPositiveTimestamp(workout.performedAt)) errors.push(`${prefix} has an invalid date.`);
      if (!WORKOUT_TYPES.has(workout.type)) errors.push(`${prefix} has an invalid workout type.`);
      if (!ENERGY_LEVELS.has(workout.energy)) errors.push(`${prefix} has an invalid energy level.`);
      if (typeof workout.notes !== "string") errors.push(`${prefix} notes must be text.`);

      if (!isRecord(workout.exercises) || Object.keys(workout.exercises).length === 0) {
        errors.push(`${prefix} must contain at least one exercise.`);
      } else {
        for (const [name, exercise] of Object.entries(workout.exercises)) {
          if (!name.trim() || !isRecord(exercise)) {
            errors.push(`${prefix} contains an invalid exercise.`);
            continue;
          }
          if (!Number.isFinite(exercise.weight) || exercise.weight < 0) {
            errors.push(`${prefix}: ${name} has an invalid weight.`);
          }
          if (
            !Array.isArray(exercise.reps) ||
            exercise.reps.length === 0 ||
            exercise.reps.some((reps) => !Number.isInteger(reps) || reps < 0)
          ) {
            errors.push(`${prefix}: ${name} has invalid repetitions.`);
          }
        }
      }
    });
  }

  if (!Array.isArray(value.bodyweightEntries)) {
    errors.push("Body-weight entries must be an array.");
  } else {
    value.bodyweightEntries.forEach((entry, index) => {
      if (
        !isRecord(entry) ||
        !isPositiveTimestamp(entry.recordedAt) ||
        !Number.isFinite(entry.kilograms) ||
        entry.kilograms <= 0
      ) {
        errors.push(`Body-weight entry ${index + 1} is invalid.`);
      }
    });
  }

  return { valid: errors.length === 0, errors };
}
