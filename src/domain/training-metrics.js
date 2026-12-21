const DAY_MS = 24 * 60 * 60 * 1000;

function validWorkout(workout) {
  return workout && typeof workout === "object" &&
    Number.isFinite(workout.performedAt) &&
    workout.exercises && typeof workout.exercises === "object";
}

export function calculateWorkoutVolume(workout) {
  if (!validWorkout(workout)) return 0;

  return Object.values(workout.exercises).reduce((total, exercise) => {
    if (!exercise || !Number.isFinite(exercise.weight) || !Array.isArray(exercise.reps)) {
      return total;
    }
    const reps = exercise.reps.reduce(
      (sum, value) => sum + (Number.isInteger(value) && value > 0 ? value : 0),
      0
    );
    return total + exercise.weight * reps;
  }, 0);
}

export function estimateOneRepMax(weight, reps) {
  if (
    !Number.isFinite(weight) ||
    weight <= 0 ||
    !Number.isInteger(reps) ||
    reps < 1 ||
    reps > 10
  ) {
    return null;
  }
  return weight * (1 + reps / 30);
}

export function getExerciseHistory(workouts, exerciseName) {
  if (!Array.isArray(workouts) || typeof exerciseName !== "string") return [];

  return workouts
    .filter((workout) => validWorkout(workout) && workout.exercises[exerciseName])
    .map((workout) => {
      const exercise = workout.exercises[exerciseName];
      return {
        workoutId: workout.id,
        performedAt: workout.performedAt,
        type: workout.type,
        weight: exercise.weight,
        reps: [...exercise.reps],
        estimatedOneRepMax: exercise.reps.reduce((best, reps) => {
          const estimate = estimateOneRepMax(exercise.weight, reps);
          return estimate === null ? best : Math.max(best, estimate);
        }, 0) || null
      };
    })
    .sort((a, b) => a.performedAt - b.performedAt);
}

export function getExerciseBest(workouts, exerciseName) {
  const history = getExerciseHistory(workouts, exerciseName);
  return history.reduce((best, entry) => {
    if (entry.estimatedOneRepMax === null) return best;
    if (!best || entry.estimatedOneRepMax > best.estimatedOneRepMax) return entry;
    return best;
  }, null);
}

export function getWeeklySummary(workouts, now = Date.now()) {
  const start = now - 7 * DAY_MS;
  const recent = (Array.isArray(workouts) ? workouts : [])
    .filter((workout) => validWorkout(workout) && workout.performedAt >= start && workout.performedAt <= now);

  return {
    sessions: recent.length,
    totalVolume: recent.reduce((sum, workout) => sum + calculateWorkoutVolume(workout), 0),
    byType: {
      Push: recent.filter((workout) => workout.type === "Push").length,
      Pull: recent.filter((workout) => workout.type === "Pull").length,
      Legs: recent.filter((workout) => workout.type === "Legs").length
    }
  };
}
