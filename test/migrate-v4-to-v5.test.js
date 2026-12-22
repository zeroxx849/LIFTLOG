import test from "node:test";
import assert from "node:assert/strict";
import { migrateV4ToV5 } from "../src/domain/migrate-v4-to-v5.js";
import { validateStore } from "../src/domain/validate-store.js";
const base=(overrides={})=>({schemaVersion:4,preferences:{restSeconds:90},bodyweightEntries:[],workouts:[{id:"a",performedAt:1700000000000,type:"Pull",energy:"Good",notes:"",exercises:{Row:{weight:30,reps:[8,7,6]}}}],...overrides});

test("migrates v4 reps into per-set records preserving historical load",()=>{
 const r=migrateV4ToV5(base()); assert.equal(r.ok,true);
 assert.deepEqual(r.data.workouts[0].exercises.Row.sets,[{weight:30,reps:8,type:"working"},{weight:30,reps:7,type:"working"},{weight:30,reps:6,type:"working"}]);
 assert.equal(validateStore(r.data).valid,true);
});
test("normalises out-of-range rest preferences",()=>{
 for(const [input,expected] of [[0,15],[-5,15],[601,600],[900,600]]){
  const r=migrateV4ToV5(base({preferences:{restSeconds:input}}));
  assert.equal(r.data.preferences.restSeconds,expected); assert.ok(r.report.warnings.length); assert.equal(validateStore(r.data).valid,true);
 }
});
test("isolates malformed bodyweight entries while keeping valid entries",()=>{
 const r=migrateV4ToV5(base({bodyweightEntries:[{recordedAt:1700000000001,kilograms:60},{recordedAt:-1,kilograms:55},null,{recordedAt:1700000000002,kilograms:0}]}));
 assert.deepEqual(r.data.bodyweightEntries,[{recordedAt:1700000000001,kilograms:60}]); assert.equal(r.report.bodyweightEntriesKept,1); assert.equal(r.report.warnings.length,3); assert.equal(validateStore(r.data).valid,true);
});
test("keeps recoverable workouts, repairs metadata, and reports skipped records",()=>{
 const valid={id:"dup",performedAt:1700000000000,type:"Legs",energy:"Unknown",notes:4,exercises:{Squat:{weight:40,reps:[5,null,5]}}};
 const second={...valid,performedAt:1700000000001,exercises:{Press:{weight:20,reps:[8]}}};
 const r=migrateV4ToV5(base({workouts:[valid,second,{type:"invalid"},{id:"empty",performedAt:1700000000002,type:"Push",energy:"Good",notes:"",exercises:{Bad:{weight:-1,reps:[2]}}}]}));
 assert.equal(r.data.workouts.length,2); assert.notEqual(r.data.workouts[0].id,r.data.workouts[1].id);
 assert.equal(r.data.workouts[0].energy,"Average"); assert.equal(r.data.workouts[0].notes,"");
 assert.equal(r.data.workouts[0].exercises.Squat.sets.length,2); assert.ok(r.report.warnings.length>=5); assert.equal(validateStore(r.data).valid,true);
});
test("uses a safe default for a malformed rest preference",()=>{
 const r=migrateV4ToV5(base({preferences:{restSeconds:"90"}})); assert.equal(r.data.preferences.restSeconds,90);
 assert.match(r.report.warnings.join(" "),/rest preference was invalid/);
});
test("rejects unsupported versions",()=>assert.equal(migrateV4ToV5({schemaVersion:3}).ok,false));
test("refuses a wholly unrecoverable v4 backup instead of returning empty history",()=>{
 const r=migrateV4ToV5(base({workouts:[{type:"bad"}]}));
 assert.equal(r.ok,false);
 assert.match(r.error,/No recoverable records/);
 assert.ok(r.report.warnings.length);
});
