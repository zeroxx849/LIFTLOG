import test from "node:test";import assert from "node:assert/strict";import{calculateWorkoutVolume,estimateOneRepMax,getExerciseBest,getExerciseHistory,getWeeklySummary}from"../src/domain/training-metrics.js";
const workouts=[{id:"a",performedAt:1700000000000,type:"Push",exercises:{Press:{sets:[{weight:20,reps:8,type:"working"},{weight:18,reps:7,type:"drop"}]}}},{id:"b",performedAt:1700000100000,type:"Push",exercises:{Press:{sets:[{weight:22,reps:8,type:"working"}]}}}];
test("calculates volume from individual set loads",()=>assert.equal(calculateWorkoutVolume(workouts[0]),286));
test("returns bounded Epley estimates",()=>{assert.equal(estimateOneRepMax(30,5),35);assert.equal(estimateOneRepMax(30,11),null);});
test("returns chronological per-set history",()=>{const h=getExerciseHistory([...workouts].reverse(),"Press");assert.deepEqual(h.map(x=>x.workoutId),["a","b"]);assert.equal(h[0].sets[1].weight,18);});
test("finds best estimated performance",()=>assert.equal(getExerciseBest(workouts,"Press").workoutId,"b"));
test("summarises seven days excluding future sessions",()=>{const now=1700000200000,s=getWeeklySummary([...workouts,{id:"future",performedAt:now+1,type:"Legs",exercises:{Squat:{sets:[{weight:40,reps:5,type:"working"}]}}}],now);assert.equal(s.sessions,2);assert.equal(s.totalVolume,462);});
