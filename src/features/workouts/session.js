const TYPES=new Set(["Push","Pull","Legs","Upper","Lower","Chest + Triceps","Back + Biceps","Quadriceps + Calves","Shoulders","Hamstrings + Glutes + Core"]),ENERGIES=new Set(["Good","Average","Low"]),SET_TYPES=new Set(["working","warmup","drop","failure"]);
function copy(s){return{...s,exercises:s.exercises.map(e=>({...e,sets:e.sets.map(x=>({...x}))}))};}
function indexOf(s,name){const i=s.exercises.findIndex(e=>e.name===name);if(i<0)throw new Error("Exercise not found: "+name);return i;}
export function createWorkoutSession({id="session-"+Date.now(),performedAt=Date.now(),type="Push",energy="Average",notes="",exercises=[]}={}){
 if(!TYPES.has(type)||!ENERGIES.has(energy))throw new Error("Invalid session details.");
 return{id,performedAt,type,energy,notes,exercises:exercises.map(e=>({name:e.name,notes:e.notes??"",repRange:typeof e.repRange==="string"?e.repRange:"",restSeconds:Number.isInteger(e.restSeconds)&&e.restSeconds>=15&&e.restSeconds<=600?e.restSeconds:90,sets:Array.isArray(e.sets)?e.sets.slice(0,20).map(s=>({weight:Number.isFinite(s.weight)?s.weight:0,reps:Number.isInteger(s.reps)?s.reps:null,type:SET_TYPES.has(s.type)?s.type:"working",completed:false})):Array.from({length:Math.max(1,Math.min(20,e.sets??3))},(_,i)=>({weight:Number.isFinite(e.weight)?e.weight:0,reps:Number.isInteger(e.reps?.[i])?e.reps[i]:null,type:"working",completed:false}))}))};
}
export function updateSessionDetails(s,c={}){const n=copy(s);if(c.type!==undefined){if(!TYPES.has(c.type))throw new Error("Invalid workout type.");n.type=c.type;}if(c.energy!==undefined){if(!ENERGIES.has(c.energy))throw new Error("Invalid energy level.");n.energy=c.energy;}if(c.notes!==undefined)n.notes=String(c.notes);return n;}
export function addExercise(s,{name,weight=0,sets=3}={}){const clean=typeof name==="string"?name.trim():"";if(!clean)throw new Error("Exercise name is required.");if(s.exercises.some(e=>e.name.toLowerCase()===clean.toLowerCase()))throw new Error("Exercise already exists in this session.");const n=copy(s);n.exercises.push({name:clean,notes:"",sets:Array.from({length:Math.max(1,Math.min(20,sets))},()=>({weight,reps:null,type:"working",completed:false}))});return n;}
export function updateSetWeight(s,name,i,weight){if(!Number.isFinite(weight)||weight<0)throw new Error("Weight must be zero or greater.");const n=copy(s),set=n.exercises[indexOf(n,name)].sets[i];if(!set)throw new Error("Set not found.");set.weight=weight;return n;}
export function updateExerciseWeight(s,name,weight){const n=copy(s),ex=n.exercises[indexOf(n,name)];ex.sets.forEach(set=>set.weight=weight);return n;}
export function updateSetReps(s,name,i,reps){if(reps!==null&&(!Number.isInteger(reps)||reps<0))throw new Error("Repetitions must be a non-negative whole number or null.");const n=copy(s),set=n.exercises[indexOf(n,name)].sets[i];if(!set)throw new Error("Set not found.");set.reps=reps;if(reps===null||reps===0)set.completed=false;return n;}
export function updateSetType(s,name,i,type){if(!SET_TYPES.has(type))throw new Error("Invalid set type.");const n=copy(s),set=n.exercises[indexOf(n,name)].sets[i];if(!set)throw new Error("Set not found.");set.type=type;return n;}
export function setSetCompleted(s,name,i,completed=true){const n=copy(s),set=n.exercises[indexOf(n,name)].sets[i];if(!set)throw new Error("Set not found.");if(completed&&(!Number.isInteger(set.reps)||set.reps<1))throw new Error("Enter a positive rep count before completing a set.");set.completed=Boolean(completed);return n;}
export function addSet(s,name,{type="working",position="end"}={}){if(!SET_TYPES.has(type))throw new Error("Invalid set type.");const n=copy(s),ex=n.exercises[indexOf(n,name)];if(ex.sets.length>=20)throw new Error("An exercise cannot have more than 20 sets.");const last=ex.sets.at(-1);const set={weight:type==="warmup"?0:last.weight,reps:null,type,completed:false};if(position==="start")ex.sets.unshift(set);else ex.sets.push(set);return n;}
export function removeSet(s,name,i){const n=copy(s),ex=n.exercises[indexOf(n,name)];if(ex.sets.length<=1)throw new Error("An exercise must keep at least one set.");if(!ex.sets[i])throw new Error("Set not found.");ex.sets.splice(i,1);return n;}
export function buildWorkoutRecord(s){const exercises={};for(const ex of s.exercises){const sets=ex.sets.filter(x=>x.completed&&Number.isInteger(x.reps)&&x.reps>0).map(({weight,reps,type})=>({weight,reps,type}));if(sets.length)exercises[ex.name]={sets,notes:ex.notes||""};}
 if(!Object.keys(exercises).length)return{ok:false,error:"Complete at least one set before saving."};
 return{ok:true,workout:{id:String(s.id),performedAt:s.performedAt,type:s.type,energy:s.energy,exercises,notes:s.notes}};
}

export function substituteExercise(s, oldName, replacement) {
  const clean = typeof replacement?.name === "string" ? replacement.name.trim() : "";
  if (!clean) throw new Error("A replacement exercise name is required.");
  const currentIndex = indexOf(s, oldName);
  if (s.exercises.some((exercise, i) => i !== currentIndex && exercise.name.toLowerCase() === clean.toLowerCase())) {
    throw new Error("That exercise is already in this session.");
  }
  const current = s.exercises[currentIndex];
  const count = Math.max(1, Math.min(20, current.sets.length));
  const sourceSets = Array.isArray(replacement.sets) ? replacement.sets : [];
  const nextExercise = {
    name: clean,
    notes: "",
    repRange: typeof replacement.repRange === "string" ? replacement.repRange : current.repRange,
    restSeconds: Number.isInteger(replacement.restSeconds) && replacement.restSeconds >= 15 && replacement.restSeconds <= 600
      ? replacement.restSeconds : current.restSeconds,
    sets: Array.from({ length: count }, (_, i) => ({
      weight: Number.isFinite(sourceSets[i]?.weight) && sourceSets[i].weight >= 0 ? sourceSets[i].weight : 0,
      reps: Number.isInteger(sourceSets[i]?.reps) && sourceSets[i].reps >= 1 ? sourceSets[i].reps : null,
      type: "working",
      completed: false
    }))
  };
  const n = copy(s);
  if (current.sets.some((set) => set.completed)) {
    n.exercises.push(nextExercise);
  } else {
    n.exercises[currentIndex] = nextExercise;
  }
  return n;
}

export function createSessionFromWorkout(workout) {
  if (!workout || typeof workout !== "object" || !workout.exercises || typeof workout.exercises !== "object") {
    throw new Error("A valid saved workout is required.");
  }
  const session = createWorkoutSession({
    id: workout.id,
    performedAt: workout.performedAt,
    type: workout.type,
    energy: workout.energy,
    notes: workout.notes,
    exercises: Object.entries(workout.exercises).map(([name, exercise]) => ({
      name,
      notes: exercise.notes ?? "",
      sets: exercise.sets
    }))
  });
  for (const exercise of session.exercises) {
    exercise.sets.forEach((set) => { set.completed = true; });
  }
  return session;
}
