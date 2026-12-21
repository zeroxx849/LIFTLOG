const DAY_MS = 86400000;
const WEEK_MS = DAY_MS * 7;
const MONTH_DAYS = 30;

const MUSCLE_GROUPS = Object.freeze({
  "Incline dumbbell press": "Chest",
  "Machine chest press": "Chest",
  "Cable chest fly": "Chest",
  "Rope triceps pushdown": "Triceps",
  "Overhead cable triceps extension": "Triceps",
  "Neutral-grip lat pulldown": "Back",
  "Chest-supported row": "Back",
  "Incline dumbbell curl": "Biceps",
  "Rope hammer curl": "Biceps",
  "Smith machine squat": "Quadriceps",
  "Leg extension": "Quadriceps",
  "Standing calf raise": "Calves",
  "Seated calf raise": "Calves",
  "Seated dumbbell shoulder press": "Shoulders",
  "Cable lateral raise": "Shoulders",
  "Reverse pec deck": "Rear delts",
  "Romanian deadlift": "Hamstrings",
  "Seated leg curl": "Hamstrings",
  "Dumbbell glute bridge": "Glutes",
  "Forearm plank": "Core"
});

function validWorkout(workout) {
  return Boolean(workout && typeof workout === "object" &&
    Number.isFinite(workout.performedAt) && workout.exercises &&
    typeof workout.exercises === "object" && !Array.isArray(workout.exercises));
}

function validSet(set) {
  return Boolean(set && typeof set === "object" &&
    Number.isFinite(set.weight) && set.weight >= 0 &&
    Number.isInteger(set.reps) && set.reps > 0);
}

function sortedWorkouts(workouts) {
  return (Array.isArray(workouts) ? workouts : [])
    .filter(validWorkout)
    .slice()
    .sort((a, b) => a.performedAt - b.performedAt);
}

function workoutSets(workout) {
  return Object.values(workout.exercises).flatMap((exercise) =>
    Array.isArray(exercise?.sets) ? exercise.sets.filter(validSet) : []
  );
}

export function calculateWorkoutVolume(workout) {
  if (!validWorkout(workout)) return 0;
  return workoutSets(workout).reduce((total, set) => total + set.weight * set.reps, 0);
}

export function estimateOneRepMax(weight, reps) {
  if (!Number.isFinite(weight) || weight <= 0 ||
      !Number.isInteger(reps) || reps < 1 || reps > 10) return null;
  return weight * (1 + reps / 30);
}

export function getExerciseHistory(workouts, name) {
  if (typeof name !== "string") return [];
  return sortedWorkouts(workouts)
    .filter((workout) => workout.exercises[name] &&
      Array.isArray(workout.exercises[name].sets))
    .map((workout) => {
      const exercise = workout.exercises[name];
      const sets = exercise.sets.filter(validSet).map((set) => ({ ...set }));
      const estimates = sets.map((set) => estimateOneRepMax(set.weight, set.reps)).filter(Number.isFinite);
      return {
        workoutId: workout.id,
        performedAt: workout.performedAt,
        type: workout.type,
        sets,
        totalVolume: sets.reduce((sum, set) => sum + set.weight * set.reps, 0),
        bestEstimatedOneRepMax: estimates.length ? Math.max(...estimates) : null
      };
    });
}

export function getExerciseBest(workouts, name) {
  const history = getExerciseHistory(workouts, name);
  return history.reduce((best, entry) => {
    if (!entry.bestEstimatedOneRepMax) return best;
    return !best || entry.bestEstimatedOneRepMax > best.bestEstimatedOneRepMax ? entry : best;
  }, null);
}

export function getExerciseNames(workouts) {
  return [...new Set(sortedWorkouts(workouts).flatMap((workout) =>
    Object.keys(workout.exercises)
  ))].sort((a, b) => a.localeCompare(b));
}

export function getExercisePersonalRecords(workouts, name) {
  const history = getExerciseHistory(workouts, name);
  const sets = history.flatMap((entry) => entry.sets.map((set) => ({
    ...set, workoutId: entry.workoutId, performedAt: entry.performedAt
  })));
  const heaviest = sets.filter((set) => set.weight > 0)
    .reduce((best, set) => !best || set.weight > best.weight ? set : best, null);
  const mostReps = sets.reduce((best, set) => !best || set.reps > best.reps ? set : best, null);
  const bestEstimate = history.reduce((best, entry) =>
    entry.bestEstimatedOneRepMax !== null &&
    (!best || entry.bestEstimatedOneRepMax > best.value)
      ? { value: entry.bestEstimatedOneRepMax, performedAt: entry.performedAt, workoutId: entry.workoutId }
      : best, null);
  return { heaviest, mostReps, bestEstimate };
}

export function getWeeklySummary(workouts, now = Date.now()) {
  const recent = sortedWorkouts(workouts).filter((workout) =>
    workout.performedAt >= now - WEEK_MS && workout.performedAt <= now
  );
  const byType = {};
  for (const workout of recent) byType[workout.type] = (byType[workout.type] ?? 0) + 1;
  return {
    sessions: recent.length,
    totalVolume: recent.reduce((sum, workout) => sum + calculateWorkoutVolume(workout), 0),
    totalSets: recent.reduce((sum, workout) => sum + workoutSets(workout).length, 0),
    byType
  };
}

export function getPeriodSummary(workouts, endAt = Date.now(), days = 7) {
  const startAt = endAt - days * DAY_MS;
  const records = sortedWorkouts(workouts).filter((workout) =>
    workout.performedAt >= startAt && workout.performedAt <= endAt
  );
  return {
    startAt,
    endAt,
    days,
    sessions: records.length,
    totalVolume: records.reduce((sum, workout) => sum + calculateWorkoutVolume(workout), 0),
    totalSets: records.reduce((sum, workout) => sum + workoutSets(workout).length, 0),
    averageVolumePerSession: records.length
      ? records.reduce((sum, workout) => sum + calculateWorkoutVolume(workout), 0) / records.length
      : 0
  };
}

export function comparePeriods(workouts, endAt = Date.now(), days = 7) {
  const current = getPeriodSummary(workouts, endAt, days);
  const previous = getPeriodSummary(workouts, current.startAt - 1, days);
  const compare = (key) => {
    const before = previous[key], after = current[key];
    return {
      previous: before,
      current: after,
      difference: after - before,
      percentChange: before === 0 ? (after === 0 ? 0 : null) : ((after - before) / before) * 100
    };
  };
  return { current, previous, sessions: compare("sessions"), totalVolume: compare("totalVolume"), totalSets: compare("totalSets") };
}

export function getVolumeTrend(workouts, { endAt = Date.now(), weeks = 8 } = {}) {
  const records = sortedWorkouts(workouts);
  return Array.from({ length: weeks }, (_, index) => {
    const end = endAt - (weeks - index - 1) * WEEK_MS;
    const start = end - WEEK_MS;
    const entries = records.filter((workout) => workout.performedAt > start && workout.performedAt <= end);
    return {
      startAt: start,
      endAt: end,
      label: new Date(end).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      sessions: entries.length,
      volume: entries.reduce((sum, workout) => sum + calculateWorkoutVolume(workout), 0)
    };
  });
}

export function getMonthlySummaries(workouts, { endAt = Date.now(), months = 6 } = {}) {
  const records = sortedWorkouts(workouts);
  const end = new Date(endAt);
  return Array.from({ length: months }, (_, index) => {
    const date = new Date(end.getFullYear(), end.getMonth() - (months - index - 1), 1);
    const next = new Date(date.getFullYear(), date.getMonth() + 1, 1);
    const entries = records.filter((workout) => workout.performedAt >= date.getTime() && workout.performedAt < next.getTime());
    return {
      startAt: date.getTime(),
      endAt: next.getTime(),
      label: date.toLocaleDateString(undefined, { month: "short" }),
      sessions: entries.length,
      volume: entries.reduce((sum, workout) => sum + calculateWorkoutVolume(workout), 0),
      sets: entries.reduce((sum, workout) => sum + workoutSets(workout).length, 0)
    };
  });
}

export function getMuscleGroupSummary(workouts, { endAt = Date.now(), days = 30 } = {}) {
  const startAt = endAt - days * DAY_MS;
  const result = {};
  for (const workout of sortedWorkouts(workouts)) {
    if (workout.performedAt < startAt || workout.performedAt > endAt) continue;
    for (const [name, exercise] of Object.entries(workout.exercises)) {
      const group = MUSCLE_GROUPS[name] ?? "Unclassified";
      const sets = Array.isArray(exercise?.sets) ? exercise.sets.filter(validSet) : [];
      const entry = result[group] ??= { group, sets: 0, volume: 0, exercises: new Set() };
      entry.sets += sets.length;
      entry.volume += sets.reduce((sum, set) => sum + set.weight * set.reps, 0);
      if (sets.length) entry.exercises.add(name);
    }
  }
  return Object.values(result)
    .map((entry) => ({ ...entry, exercises: [...entry.exercises] }))
    .sort((a, b) => b.sets - a.sets || a.group.localeCompare(b.group));
}

export function getStrengthTrend(workouts, name) {
  return getExerciseHistory(workouts, name).map((entry) => ({
    workoutId: entry.workoutId,
    performedAt: entry.performedAt,
    estimatedOneRepMax: entry.bestEstimatedOneRepMax,
    bestLoggedSet: entry.sets.reduce((best, set) =>
      !best || set.weight * set.reps > best.weight * best.reps ? set : best, null)
  })).filter((entry) => entry.estimatedOneRepMax !== null);
}

export const PROGRESS_PERIODS = Object.freeze({ weekly: 7, monthly: 30 });
export const MUSCLE_GROUP_MAPPING = MUSCLE_GROUPS;
