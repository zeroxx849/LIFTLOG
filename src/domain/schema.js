export const CURRENT_SCHEMA_VERSION = 4;

export function createEmptyStore() {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    preferences: {
      restSeconds: 90
    },
    workouts: [],
    bodyweightEntries: []
  };
}

export function isCurrentStore(value) {
  return Boolean(
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    value.schemaVersion === CURRENT_SCHEMA_VERSION &&
    value.preferences &&
    typeof value.preferences === "object" &&
    Array.isArray(value.workouts) &&
    Array.isArray(value.bodyweightEntries)
  );
}
