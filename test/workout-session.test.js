import test from "node:test";import assert from "node:assert/strict";import{createWorkoutSession,updateSessionDetails,addExercise,updateSetWeight,updateSetReps,updateSetType,setSetCompleted,addSet,removeSet,buildWorkoutRecord,createSessionFromWorkout}from"../src/features/workouts/session.js";
test("session metadata edits preserve set drafts",()=>{let s=createWorkoutSession({id:"s1",exercises:[{name:"Squat",sets:2}]});s=updateSetReps(s,"Squat",0,8);s=updateSessionDetails(s,{type:"Legs",energy:"Low"});assert.equal(s.type,"Legs");assert.equal(s.exercises[0].sets[0].reps,8);});
test("saves only completed sets with each set's own load and type",()=>{let s=createWorkoutSession({id:"s2",exercises:[{name:"Squat",sets:2}]});s=updateSetWeight(s,"Squat",0,40);s=updateSetReps(s,"Squat",0,8);s=updateSetType(s,"Squat",0,"warmup");s=setSetCompleted(s,"Squat",0);s=updateSetWeight(s,"Squat",1,50);s=updateSetReps(s,"Squat",1,6);const r=buildWorkoutRecord(s);assert.equal(r.ok,true);assert.deepEqual(r.workout.exercises.Squat.sets,[{weight:40,reps:8,type:"warmup"}]);});
test("cannot complete a set without positive reps",()=>{const s=createWorkoutSession({exercises:[{name:"Press",sets:1}]});assert.throws(()=>setSetCompleted(s,"Press",0),/positive rep count/);});
test("adds and removes sets without mutating original and carries forward load",()=>{const s=createWorkoutSession({exercises:[{name:"Row",weight:25,sets:1}]});const expanded=addSet(s,"Row");assert.equal(s.exercises[0].sets.length,1);assert.equal(expanded.exercises[0].sets.length,2);assert.equal(expanded.exercises[0].sets[1].weight,25);assert.equal(removeSet(expanded,"Row",1).exercises[0].sets.length,1);});
test("supports custom exercises and rejects duplicate names",()=>{const s=addExercise(createWorkoutSession(),{name:"Cable row",sets:2});assert.equal(s.exercises[0].name,"Cable row");assert.throws(()=>addExercise(s,{name:" cable row "}),/already exists/);});
test("unfinished sessions cannot be saved",()=>assert.equal(buildWorkoutRecord(createWorkoutSession({exercises:[{name:"Squat",sets:2}]})).ok,false));

test("personalized split sessions retain exercise targets and rest durations",()=>{const s=createWorkoutSession({type:"Chest + Triceps",exercises:[{name:"Incline dumbbell press",sets:2,repRange:"8–12",restSeconds:120}]});assert.equal(s.type,"Chest + Triceps");assert.equal(s.exercises[0].repRange,"8–12");assert.equal(s.exercises[0].restSeconds,120);});

test("adds an optional warm-up set before working sets without assuming a load", () => {
  const session = createWorkoutSession({ exercises: [{ name: "Squat", weight: 40, sets: 2 }] });
  const next = addSet(session, "Squat", { type: "warmup", position: "start" });
  assert.equal(next.exercises[0].sets.length, 3);
  assert.deepEqual(next.exercises[0].sets[0], { weight: 0, reps: null, type: "warmup", completed: false });
  assert.equal(next.exercises[0].sets[1].weight, 40);
  assert.equal(session.exercises[0].sets.length, 2);
});

test("rejects unsupported set types when adding a set", () => {
  const session = createWorkoutSession({ exercises: [{ name: "Squat", sets: 2 }] });
  assert.throws(() => addSet(session, "Squat", { type: "unknown" }), /Invalid set type/);
});

test("reconstructs an editable session from a saved workout without losing set data", () => {
  const saved = {
    id: "saved-1", performedAt: 1700000000000, type: "Legs", energy: "Good", notes: "Original note",
    exercises: { Squat: { notes: "Depth cue", sets: [
      { weight: 40, reps: 8, type: "working" },
      { weight: 30, reps: 10, type: "warmup" }
    ] } }
  };
  const session = createSessionFromWorkout(saved);
  assert.equal(session.id, saved.id);
  assert.equal(session.performedAt, saved.performedAt);
  assert.ok(session.exercises[0].sets.every((set) => set.completed));
  assert.equal(session.exercises[0].notes, "Depth cue");
  assert.deepEqual(buildWorkoutRecord(session).workout, saved);
});
