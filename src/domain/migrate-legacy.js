import { CURRENT_SCHEMA_VERSION, createEmptyStore, isCurrentStore } from "./schema.js";
const TYPES=new Set(["Push","Pull","Legs"]), ENERGIES=new Set(["Good","Average","Low"]);
const isRecord=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
function number(v){if(typeof v!=="number"&&typeof v!=="string")return null;if(typeof v==="string"&&!v.trim())return null;const n=Number(v);return Number.isFinite(n)?n:null;}
function migrateWorkout(w,i,warnings){
 if(!isRecord(w)){warnings.push("Workout "+(i+1)+" was skipped because it is not an object.");return null;}
 const t=number(w.t);
 if(t===null||t<=0||!TYPES.has(w.type)){warnings.push("Workout "+(i+1)+" was skipped because its date or type is invalid.");return null;}
 const exercises={};
 if(!isRecord(w.ex))warnings.push("Workout "+(i+1)+" has no valid exercise list.");
 for(const [raw,ex] of Object.entries(isRecord(w.ex)?w.ex:{})){
  const name=raw.trim().slice(0,100),weight=number(ex?.w);
  if(!name||!isRecord(ex)||!Array.isArray(ex.r)||weight===null||weight<0){
   warnings.push("Workout "+(i+1)+": "+raw+" was skipped because its exercise data is invalid.");continue;
  }
  const reps=ex.r.flatMap((value,index)=>{
   const parsed=number(value);
   if(parsed===null||!Number.isInteger(parsed)||parsed<1){
    warnings.push("Workout "+(i+1)+": "+name+" repetition entry "+(index+1)+" was skipped because it is invalid.");return [];
   }
   return [parsed];
  });
  const sets=reps.map(reps=>({weight,reps,type:"working"}));
  if(sets.length)exercises[name]={sets,notes:""};
  else warnings.push("Workout "+(i+1)+": "+name+" was skipped because it has no valid repetitions.");
 }
 if(!Object.keys(exercises).length){warnings.push("Workout "+(i+1)+" was skipped because it has no valid exercise records.");return null;}
 return{id:w.id==null?"legacy-"+t+"-"+i:String(w.id),performedAt:t,type:w.type,energy:ENERGIES.has(w.energy)?w.energy:"Average",exercises,notes:typeof w.note==="string"?w.note:""};
}
function migrateBodyweight(e,i,warnings){const t=number(e?.t),kg=number(e?.kg);if(!isRecord(e)||t===null||t<=0||kg===null||kg<=0){warnings.push("Body-weight entry "+(i+1)+" was skipped because its values are invalid.");return null;}return{recordedAt:t,kilograms:kg};}
export function migrateLegacyData(input){
 let legacy=input;if(typeof input==="string"){try{legacy=JSON.parse(input);}catch{return{data:createEmptyStore(),report:{migrated:false,workoutsKept:0,bodyweightEntriesKept:0,warnings:["The backup is not valid JSON."]}};}}
 if(isCurrentStore(legacy))return{data:structuredClone(legacy),report:{migrated:false,alreadyCurrent:true,workoutsKept:legacy.workouts.length,bodyweightEntriesKept:legacy.bodyweightEntries.length,warnings:[]}};
 if(!isRecord(legacy)||!Array.isArray(legacy.log))return{data:createEmptyStore(),report:{migrated:false,workoutsKept:0,bodyweightEntriesKept:0,warnings:["No recognised LIFTLOG workout history was found."]}};
 const warnings=[],workouts=legacy.log.map((w,i)=>migrateWorkout(w,i,warnings)).filter(Boolean),ids=new Set();
 workouts.forEach((w,i)=>{if(ids.has(w.id)){const original=w.id;let n=2;while(ids.has(original+"-"+n))n++;w.id=original+"-"+n;warnings.push("Workout "+(i+1)+" had a duplicate ID; a unique migration ID was assigned.");}ids.add(w.id);});
 if(legacy.bodyweight!==undefined&&!Array.isArray(legacy.bodyweight))warnings.push("Body-weight history was skipped because it is not a list.");
 const bodyweightEntries=(Array.isArray(legacy.bodyweight)?legacy.bodyweight:[]).map((e,i)=>migrateBodyweight(e,i,warnings)).filter(Boolean),rest=number(legacy.rest);
 return{data:{schemaVersion:CURRENT_SCHEMA_VERSION,preferences:{restSeconds:rest!==null&&rest>=15&&rest<=600?Math.round(rest):90},workouts,bodyweightEntries},report:{migrated:true,from:"liftlog-v3",to:"liftlog-v"+CURRENT_SCHEMA_VERSION,workoutsKept:workouts.length,bodyweightEntriesKept:bodyweightEntries.length,warnings}};
}
