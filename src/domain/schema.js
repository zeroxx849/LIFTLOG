export const CURRENT_SCHEMA_VERSION = 5;
export function createEmptyStore() {
  return { schemaVersion: 5, preferences: { restSeconds: 90 }, workouts: [], bodyweightEntries: [] };
}
export function isCurrentStore(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) &&
    value.schemaVersion === 5 && value.preferences && typeof value.preferences === "object" &&
    Array.isArray(value.workouts) && Array.isArray(value.bodyweightEntries));
}
