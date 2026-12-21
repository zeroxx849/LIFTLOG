import test from "node:test";import assert from "node:assert/strict";import{createEmptyStore}from"../src/domain/schema.js";import{validateStore}from"../src/domain/validate-store.js";
const validWorkout=()=>({id:"w1",performedAt:1700000000000,type:"Push",energy:"Good",notes:"",exercises:{Press:{notes:"",sets:[{weight:20,reps:8,type:"working"},{weight:15,reps:10,type:"warmup"}]}}});
test("accepts a valid empty v5 store",()=>assert.deepEqual(validateStore(createEmptyStore()),{valid:true,errors:[]}));
test("accepts per-set loads and supported set types",()=>{const d=createEmptyStore();d.workouts=[validWorkout()];assert.equal(validateStore(d).valid,true);});
test("rejects unsupported schema versions and invalid preferences",()=>{const d=createEmptyStore();d.schemaVersion=4;d.preferences.restSeconds=9999;const r=validateStore(d);assert.equal(r.valid,false);assert.equal(r.errors.length,2);});
test("rejects duplicate IDs",()=>{const d=createEmptyStore(),w=validWorkout();d.workouts=[w,{...w}];assert.ok(validateStore(d).errors.some(e=>e.includes("duplicate ID")));});
test("rejects invalid set loads, reps, and types",()=>{const d=createEmptyStore(),w=validWorkout();w.exercises.Press.sets[0]={weight:-2,reps:2.5,type:"unknown"};d.workouts=[w];const r=validateStore(d);assert.ok(r.errors.some(e=>e.includes("set 1 is invalid")));});

test("accepts the personalized workout split session types",()=>{const store=createEmptyStore();store.workouts=[{id:"split-1",performedAt:1700000000000,type:"Chest + Triceps",energy:"Average",exercises:{"Incline dumbbell press":{notes:"",sets:[{weight:10,reps:10,type:"working"}]}},notes:""}];assert.equal(validateStore(store).valid,true);});
