export const WORKOUT_PLAN = Object.freeze({
  "Push": {
    day: "Sunday",
    focus: "Chest, shoulders and triceps",
    exercises: [
      { name: "Incline dumbbell press", sets: 2, reps: "8–12", restSeconds: 120 },
      { name: "Machine chest press", sets: 1, reps: "8–12", restSeconds: 120 },
      { name: "Cable lateral raise", sets: 1, reps: "10–15", restSeconds: 90 },
      { name: "Rope triceps pushdown", sets: 1, reps: "10–15", restSeconds: 90 }
    ]
  },
  "Pull": {
    day: "Monday",
    focus: "Back, rear delts and biceps",
    exercises: [
      { name: "Neutral-grip lat pulldown", sets: 2, reps: "8–12", restSeconds: 120 },
      { name: "Chest-supported row", sets: 2, reps: "8–12", restSeconds: 120 },
      { name: "Reverse pec deck", sets: 1, reps: "10–15", restSeconds: 90 },
      { name: "Incline dumbbell curl", sets: 1, reps: "10–15", restSeconds: 90 }
    ]
  },
  "Legs": {
    day: "Tuesday",
    focus: "Quadriceps and calves",
    exercises: [
      { name: "Smith machine squat", sets: 2, reps: "8–12", restSeconds: 150 },
      { name: "Leg extension", sets: 2, reps: "10–15", restSeconds: 90 },
      { name: "Standing calf raise", sets: 2, reps: "10–15", restSeconds: 90 }
    ]
  },
  "Upper": {
    day: "Thursday",
    focus: "A lighter second upper-body exposure",
    exercises: [
      { name: "Machine chest press", sets: 1, reps: "8–12", restSeconds: 120 },
      { name: "Chest-supported row", sets: 1, reps: "8–12", restSeconds: 120 },
      { name: "Seated dumbbell shoulder press", sets: 1, reps: "8–12", restSeconds: 120 },
      { name: "Rope hammer curl", sets: 1, reps: "10–15", restSeconds: 90 },
      { name: "Overhead cable triceps extension", sets: 1, reps: "10–15", restSeconds: 90 }
    ]
  },
  "Lower": {
    day: "Friday",
    focus: "Hamstrings, glutes, calves and core",
    exercises: [
      { name: "Romanian deadlift", sets: 2, reps: "8–12", restSeconds: 150 },
      { name: "Seated leg curl", sets: 2, reps: "10–15", restSeconds: 90 },
      { name: "Dumbbell glute bridge", sets: 1, reps: "10–15", restSeconds: 90 },
      { name: "Seated calf raise", sets: 2, reps: "10–15", restSeconds: 90 },
      { name: "Forearm plank", sets: 2, reps: "15–30 sec", restSeconds: 60 }
    ]
  }
});

export const RECOVERY_DAYS = ["Wednesday", "Saturday"];

export function createPlannedExercises(type, previousByName = {}) {
  const plan = WORKOUT_PLAN[type];
  if (!plan) throw new Error("Unknown workout plan: " + type);
  return plan.exercises.map((item) => {
    const previous = previousByName[item.name];
    return {
      name: item.name,
      sets: Array.from({ length: item.sets }, (_, index) => ({
        weight: previous?.sets?.[index]?.weight ?? 0,
        reps: previous?.sets?.[index]?.reps ?? null,
        type: "working"
      })),
      repRange: item.reps,
      restSeconds: item.restSeconds
    };
  });
}
