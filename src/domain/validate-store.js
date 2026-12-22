import { CURRENT_SCHEMA_VERSION } from "./schema.js";
const WORKOUT_TYPES=new Set(["Push","Pull","Legs","Chest + Triceps","Back + Biceps","Quadriceps + Calves","Shoulders","Hamstrings + Glutes + Core"]), ENERGY_LEVELS=new Set(["Good","Average","Low"]), SET_TYPES=new Set(["working","warmup","drop","failure"]);
const isRecord=v=>v!==null&&typeof v==="object"&&!Array.isArray(v), isTimestamp=v=>Number.isFinite(v)&&v>0;
export function validateStore(value){
 const errors=[];
 if(!isRecord(value))return{valid:false,errors:["Store must be an object."]};
 if(value.schemaVersion!==CURRENT_SCHEMA_VERSION)errors.push("Unsupported schema version. Expected "+CURRENT_SCHEMA_VERSION+".");
 if(!isRecord(value.preferences))errors.push("Preferences must be an object.");
 else if(!Number.isInteger(value.preferences.restSeconds)||value.preferences.restSeconds<15||value.preferences.restSeconds>600)errors.push("Rest duration must be an integer between 15 and 600 seconds.");
 if(!Array.isArray(value.workouts))errors.push("Workouts must be an array.");
 else{const ids=new Set();value.workouts.forEach((w,i)=>{const p="Workout "+(i+1);if(!isRecord(w)){errors.push(p+" must be an object.");return;}
 if(typeof w.id!=="string"||!w.id)errors.push(p+" has an invalid ID.");else if(ids.has(w.id))errors.push(p+" has a duplicate ID.");else ids.add(w.id);
 if(!isTimestamp(w.performedAt))errors.push(p+" has an invalid date.");if(!WORKOUT_TYPES.has(w.type))errors.push(p+" has an invalid workout type.");if(!ENERGY_LEVELS.has(w.energy))errors.push(p+" has an invalid energy level.");if(typeof w.notes!=="string")errors.push(p+" notes must be text.");
 if(!isRecord(w.exercises)||!Object.keys(w.exercises).length){errors.push(p+" must contain at least one exercise.");return;}
 for(const [name,ex] of Object.entries(w.exercises)){if(!name.trim()||!isRecord(ex)||!Array.isArray(ex.sets)||!ex.sets.length){errors.push(p+" contains invalid exercise "+name+".");continue;}
 if(typeof ex.notes!=="string")errors.push(p+": "+name+" notes must be text.");ex.sets.forEach((s,j)=>{if(!isRecord(s)||!Number.isFinite(s.weight)||s.weight<0||!Number.isInteger(s.reps)||s.reps<1||!SET_TYPES.has(s.type))errors.push(p+": "+name+" set "+(j+1)+" is invalid.");});}
 });}
 if(!Array.isArray(value.bodyweightEntries))errors.push("Body-weight entries must be an array.");else value.bodyweightEntries.forEach((e,i)=>{if(!isRecord(e)||!isTimestamp(e.recordedAt)||!Number.isFinite(e.kilograms)||e.kilograms<=0)errors.push("Body-weight entry "+(i+1)+" is invalid.");});
 return{valid:errors.length===0,errors};
}
