import test from "node:test";import assert from "node:assert/strict";import{createBrowserStore,CURRENT_STORAGE_KEY,LEGACY_STORAGE_KEY,PREVIOUS_STORAGE_KEY}from"../src/storage/browser-store.js";import{createEmptyStore}from"../src/domain/schema.js";
function memoryStorage(initial={}){const values=new Map(Object.entries(initial));return{getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v)),values};}
const v4=()=>({schemaVersion:4,preferences:{restSeconds:60},workouts:[{id:"old",performedAt:1700000000000,type:"Legs",energy:"Average",notes:"",exercises:{Squat:{weight:40,reps:[8,8]}}}],bodyweightEntries:[]});
test("migrates v4 to v5 and retains old key",()=>{const s=memoryStorage({[PREVIOUS_STORAGE_KEY]:JSON.stringify(v4())}),r=createBrowserStore(s).load();assert.equal(r.ok,true);assert.equal(r.data.schemaVersion,5);assert.equal(r.data.workouts[0].exercises.Squat.sets[0].weight,40);assert.ok(s.getItem(PREVIOUS_STORAGE_KEY));assert.ok(s.getItem(CURRENT_STORAGE_KEY));});
test("migrates v3 directly to v5 and retains old key",()=>{const old={rest:60,log:[{id:1,t:1700000000000,type:"Legs",energy:"Average",ex:{Squat:{w:40,r:[8,8]}},note:""}],bodyweight:[]},s=memoryStorage({[LEGACY_STORAGE_KEY]:JSON.stringify(old)}),r=createBrowserStore(s).load();assert.equal(r.ok,true);assert.equal(r.data.schemaVersion,5);assert.ok(s.getItem(LEGACY_STORAGE_KEY));});
test("does not overwrite invalid current data",()=>{const s=memoryStorage({[CURRENT_STORAGE_KEY]:"{invalid"});assert.equal(createBrowserStore(s).load().ok,false);assert.equal(s.getItem(CURRENT_STORAGE_KEY),"{invalid");});
test("reports storage write failures",()=>{const s={getItem:()=>null,setItem:()=>{throw Error("quota exceeded");}};assert.match(createBrowserStore(s).save(createEmptyStore()).error,/quota exceeded/);});
test("restores validated v4 and v5 backups",()=>{const s=memoryStorage(),store=createBrowserStore(s);assert.equal(store.restore(JSON.stringify(v4())).ok,true);assert.equal(store.restore(JSON.stringify({schemaVersion:5,workouts:"bad"})).ok,false);});
test("exports a v5 backup",()=>{const s=memoryStorage(),store=createBrowserStore(s);store.save(createEmptyStore());assert.equal(JSON.parse(store.exportBackup().json).schemaVersion,5);});

test("restores explicitly versioned v3 backups through legacy migration",()=>{
 const old={schemaVersion:3,rest:60,log:[{id:1,t:1700000000000,type:"Legs",energy:"Average",ex:{Squat:{w:40,r:[8,8]}},note:""}],bodyweight:[]};
 const result=createBrowserStore(memoryStorage()).restore(JSON.stringify(old));
 assert.equal(result.ok,true); assert.equal(result.data.schemaVersion,5); assert.equal(result.data.workouts[0].exercises.Squat.sets.length,2);
});
test("does not turn an unrecognised backup into an empty successful restore",()=>{
 const result=createBrowserStore(memoryStorage()).restore(JSON.stringify({schemaVersion:3,unknown:true}));
 assert.equal(result.ok,false); assert.match(result.error,/could not be recognised safely/);
});
test("preserves valid v4 bodyweight history while skipping malformed entries",()=>{
 const old=v4(); old.bodyweightEntries=[{recordedAt:1700000000000,kilograms:62},{recordedAt:0,kilograms:61}];
 const result=createBrowserStore(memoryStorage()).restore(JSON.stringify(old));
 assert.equal(result.ok,true); assert.deepEqual(result.data.bodyweightEntries,[{recordedAt:1700000000000,kilograms:62}]);
});
test("rejects an unrecoverable restore without overwriting existing history",()=>{
 const storage=memoryStorage(); const store=createBrowserStore(storage);
 store.save({schemaVersion:5,preferences:{restSeconds:90},workouts:[{
  id:"keep",performedAt:1700000000000,type:"Legs",energy:"Good",notes:"",
  exercises:{Squat:{notes:"",sets:[{weight:20,reps:8,type:"working"}]}}
 }],bodyweightEntries:[]});
 const invalid={schemaVersion:3,log:[{t:-1,type:"Push",ex:{}}],bodyweight:[]};
 const result=store.restore(JSON.stringify(invalid));
 assert.equal(result.ok,false);
 assert.equal(store.load().data.workouts[0].id,"keep");
});
test("does not migrate an entirely invalid v4 store into empty history",()=>{
 const old=v4(); old.workouts=[{id:"bad",performedAt:-1,type:"Legs",energy:"Good",notes:"",exercises:{}}];
 const storage=memoryStorage({[PREVIOUS_STORAGE_KEY]:JSON.stringify(old)});
 const result=createBrowserStore(storage).load();
 assert.equal(result.ok,false);
 assert.equal(storage.getItem(PREVIOUS_STORAGE_KEY),JSON.stringify(old));
 assert.equal(storage.getItem(CURRENT_STORAGE_KEY),null);
});
