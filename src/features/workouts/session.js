const WORKOUT_TYPES = new Set(["Push", "Pull", "Legs"]);
const ENERGY_LEVELS = new Set(["Good", "Average", "Low"]);

function copySession(session) {
  return {
    ...session,
    exercises: session.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({ ...set }))
    }))
  };
}

function findExercise(session, name) {
  const index = session.exercises.findIndex((exercise) => exercise.name === name);
  if (index < 0) throw new Error(`Exercise not found: ${name}`);
  return index;
}

export function createWorkoutSession({
  id = `session-${Date.now()}`,
  performedAt = Date.now(),
  type = "Push",
  energy = "Average",
  notes = "",
  exercises = []
} = {}) {
  if (!WORKOUT_TYPES.has(type)) throw new Error("Invalid workout type.");
  if (!ENERGY_LEVELS.has(energy)) throw new Error("Invalid energy level.");

  return {
    id,
    performedAt,
    type,
    energy,
    notes,
    exercises: exercises.map((exercise) => ({
      name: exercise.name,
      weight: Number.isFinite(exercise.weight) && exercise.weight >= 0 ? exercise.weight : 0,
      sets: Array.from({ length: Math.max(1, Math.min(20, exercise.sets ?? 3)) }, (_, index) => ({
        reps: Number.isInteger(exercise.reps?.[index]) ? exercise.reps[index] : null,
        completed: false
      }))
    }))
  };
}

export function updateSessionDetails(session, changes = {}) {
  const next = copySession(session);
  if (changes.type !== undefined) {
    if (!WORKOUT_TYPES.has(changes.type)) throw new Error("Invalid workout type.");
    next.type = changes.type;
  }
  if (changes.energy !== undefined) {
    if (!ENERGY_LEVELS.has(changes.energy)) throw new Error("Invalid energy level.");
    next.energy = changes.energy;
  }
  if (changes.notes !== undefined) next.notes = String(changes.notes);
  return next;
}

export function addExercise(session, { name, weight = 0, sets = 3 } = {}) {
  const cleanName = typeof name === "string" ? name.trim() : "";
  if (!cleanName) throw new Error("Exercise name is required.");
  if (session.exercises.some((exercise) => exercise.name.toLowerCase() === cleanName.toLowerCase())) {
    throw new Error("Exercise already exists in this session.");
  }
  const next = copySession(session);
  next.exercises.push({
    name: cleanName,
    weight: Number.isFinite(weight) && weight >= 0 ? weight : 0,
    sets: Array.from({ length: Math.max(1, Math.min(20, sets)) }, () => ({
      reps: null,
      completed: false
    }))
  });
  return next;
}

export function updateExerciseWeight(session, name, weight) {
  if (!Number.isFinite(weight) || weight < 0) throw new Error("Weight must be zero or greater.");
  const next = copySession(session);
  next.exercises[findExercise(next, name)].weight = weight;
  return next;
}

export function updateSetReps(session, name, setIndex, reps) {
  if (reps !== null && (!Number.isInteger(reps) || reps < 0)) {
    throw new Error("Repetitions must be a non-negative whole number or null.");
  }
  const next = copySession(session);
  const exercise = next.exercises[findExercise(next, name)];
  if (!exercise.sets[setIndex]) throw new Error("Set not found.");
  exercise.sets[setIndex].reps = reps;
  if (reps === null || reps === 0) exercise.sets[setIndex].completed = false;
  return next;
}

export function setSetCompleted(session, name, setIndex, completed = true) {
  const next = copySession(session);
  const exercise = next.exercises[findExercise(next, name)];
  const set = exercise.sets[setIndex];
  if (!set) throw new Error("Set not found.");
  if (completed && (!Number.isInteger(set.reps) || set.reps < 1)) {
    throw new Error("Enter a positive rep count before completing a set.");
  }
  set.completed = Boolean(completed);
  return next;
}

export function addSet(session, name) {
  const next = copySession(session);
  const exercise = next.exercises[findExercise(next, name)];
  if (exercise.sets.length >= 20) throw new Error("An exercise cannot have more than 20 sets.");
  exercise.sets.push({ reps: null, completed: false });
  return next;
}

export function removeSet(session, name, setIndex) {
  const next = copySession(session);
  const exercise = next.exercises[findExercise(next, name)];
  if (exercise.sets.length <= 1) throw new Error("An exercise must keep at least one set.");
  if (!exercise.sets[setIndex]) throw new Error("Set not found.");
  exercise.sets.splice(setIndex, 1);
  return next;
}

/**
 * Only completed sets enter saved history. Unfinished draft entries are never
 * silently counted as performed work.
 */
export function buildWorkoutRecord(session) {
  const exercises = {};
  for (const exercise of session.exercises) {
    const completedReps = exercise.sets
      .filter((set) => set.completed && Number.isInteger(set.reps) && set.reps > 0)
      .map((set) => set.reps);
    if (completedReps.length) {
      exercises[exercise.name] = { weight: exercise.weight, reps: completedReps };
    }
  }

  if (!Object.keys(exercises).length) {
    return { ok: false, error: "Complete at least one set before saving." };
  }

  return {
    ok: true,
    workout: {
      id: String(session.id),
      performedAt: session.performedAt,
      type: session.type,
      energy: session.energy,
      exercises,
      notes: session.notes
    }
  };
}
