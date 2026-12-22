/** Upgrade recoverable v4 records to the canonical v5 per-set format. */
const WORKOUT_TYPES = new Set(["Push","Pull","Legs","Upper","Lower","Chest + Triceps","Back + Biceps","Quadriceps + Calves","Shoulders","Hamstrings + Glutes + Core"]);
const ENERGY_LEVELS = new Set(["Good","Average","Low"]);

function uniqueId(candidate, timestamp, index, used, warnings) {
  let id = typeof candidate === "string" && candidate.trim() ? candidate.trim().slice(0,160) : "migrated-"+timestamp+"-"+index;
  if (id !== candidate) warnings.push("Workout "+(index+1)+" received a safe migration ID.");
  if (used.has(id)) {
    const original=id; let suffix=2;
    while (used.has(original+"-"+suffix)) suffix++;
    id=original+"-"+suffix;
    warnings.push("Workout "+(index+1)+" had a duplicate ID; a unique migration ID was assigned.");
  }
  used.add(id); return id;
}

function migrateBodyweight(entries,warnings) {
  if (!Array.isArray(entries)) {
    if (entries != null) warnings.push("Body-weight history was skipped because it is not a list.");
    return [];
  }
  return entries.flatMap((entry,index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry) ||
        !Number.isFinite(entry.recordedAt) || entry.recordedAt<=0 ||
        !Number.isFinite(entry.kilograms) || entry.kilograms<=0) {
      warnings.push("Body-weight entry "+(index+1)+" was skipped because its values are invalid.");
      return [];
    }
    return [{recordedAt:entry.recordedAt,kilograms:entry.kilograms}];
  });
}

export function migrateV4ToV5(input) {
  if (!input || typeof input !== "object" || Array.isArray(input) || input.schemaVersion!==4 || !Array.isArray(input.workouts))
    return {ok:false,error:"This is not a recognised LIFTLOG v4 store."};
  const warnings=[], usedIds=new Set(), workouts=[];
  input.workouts.forEach((workout,index) => {
    const label="Workout "+(index+1);
    if (!workout || typeof workout!=="object" || Array.isArray(workout) ||
        !Number.isFinite(workout.performedAt) || workout.performedAt<=0 ||
        !WORKOUT_TYPES.has(workout.type) || !workout.exercises ||
        typeof workout.exercises!=="object" || Array.isArray(workout.exercises)) {
      warnings.push(label+" was skipped because its required metadata or structure is invalid.");
      return;
    }
    const exercises={};
    for (const [rawName,old] of Object.entries(workout.exercises)) {
      const name=rawName.trim().slice(0,100);
      if (!name || !old || typeof old!=="object" || Array.isArray(old) ||
          !Number.isFinite(old.weight) || old.weight<0 || !Array.isArray(old.reps)) {
        warnings.push(label+": "+rawName+" was skipped because its exercise data is invalid.");
        continue;
      }
      const sets=old.reps.flatMap((reps,setIndex) => {
        if (!Number.isInteger(reps) || reps<1) {
          warnings.push(label+": "+name+" set "+(setIndex+1)+" was skipped because its reps are invalid.");
          return [];
        }
        return [{weight:old.weight,reps,type:"working"}];
      });
      if (sets.length) exercises[name]={sets,notes:""};
      else warnings.push(label+": "+name+" was skipped because no valid sets remained.");
    }
    if (!Object.keys(exercises).length) {
      warnings.push(label+" was skipped because no valid exercises remained.");
      return;
    }
    workouts.push({
      id:uniqueId(workout.id,workout.performedAt,index,usedIds,warnings),
      performedAt:workout.performedAt,
      type:workout.type,
      energy:ENERGY_LEVELS.has(workout.energy)?workout.energy:"Average",
      notes:typeof workout.notes==="string"?workout.notes.slice(0,5000):"",
      exercises
    });
    if (!ENERGY_LEVELS.has(workout.energy)) warnings.push(label+" had an invalid energy label; Average was used.");
    if (typeof workout.notes!=="string") warnings.push(label+" had invalid notes; an empty note was used.");
  });

  const rawRest=input.preferences?.restSeconds;
  let restSeconds=Number.isInteger(rawRest)?rawRest:90;
  if (restSeconds<15 || restSeconds>600) {
    restSeconds=Math.min(600,Math.max(15,restSeconds));
    warnings.push("The saved rest preference was outside the supported range and was adjusted to "+restSeconds+" seconds.");
  } else if (!Number.isInteger(rawRest)) {
    warnings.push("The saved rest preference was invalid; 90 seconds was used.");
  }
  const bodyweightEntries=migrateBodyweight(input.bodyweightEntries,warnings);
  if (input.workouts.length>0 && workouts.length===0 && bodyweightEntries.length===0) {
    return {ok:false,error:"No recoverable records were found in this v4 backup.",report:{from:4,to:5,workoutsKept:0,bodyweightEntriesKept:0,warnings}};
  }
  return {
    ok:true,
    data:{schemaVersion:5,preferences:{restSeconds},workouts,bodyweightEntries},
    report:{from:4,to:5,workoutsKept:workouts.length,bodyweightEntriesKept:bodyweightEntries.length,warnings}
  };
}
