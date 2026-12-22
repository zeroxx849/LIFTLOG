import { createBrowserStore } from "../storage/browser-store.js";
import { createWorkoutDraftStore } from "../storage/workout-draft-store.js";
import {
  createWorkoutSession, createSessionFromWorkout, updateSessionDetails, addExercise, updateSetWeight,
  updateSetReps, updateSetType, setSetCompleted, addSet, removeSet, buildWorkoutRecord, substituteExercise
} from "../features/workouts/session.js";
import {
  createRestTimer, startRestTimer, pauseRestTimer, addRestTime, getRestTimeRemaining
} from "../features/workouts/rest-timer.js";
import { getWeeklySummary, calculateWorkoutVolume, comparePeriods, getMonthlySummaries, getVolumeTrend, getExerciseNames, getExerciseHistory, getExerciseBest, getExercisePersonalRecords, getMuscleGroupSummary, getStrengthTrend } from "../domain/training-metrics.js";
import { WORKOUT_PLAN, RECOVERY_DAYS, LIGHT_ACTIVITY_DAYS, createPlannedExercises } from "../features/workouts/program.js";
import { getExerciseGuidance } from "../features/workouts/exercise-guidance.js";
import { EXERCISE_SUBSTITUTIONS } from "../features/workouts/exercise-substitutions.js";

const $ = (selector) => document.querySelector(selector);
const app = $("#app");
const store = createBrowserStore();
const draftStore = createWorkoutDraftStore();
let data = null;
let page = "workout";
let progressExercise = "";
let progressRange = "weekly";
let session = null;
let editingWorkoutId = null;
let preEditSession = null;
let preEditPage = "history";
let sessionDrafts = {};
let draftStatus = "Draft saved on this device.";
let notice = "";
let noticeIsError = false;
let restoreDetails = "";
let restoreDetailsIsError = false;
let restTimer = createRestTimer(90);
let restInterval = null;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function previousExercise(name) {
  const latest = data.workouts.filter((workout) => workout.exercises?.[name])
    .sort((a, b) => b.performedAt - a.performedAt)[0];
  return latest?.exercises[name] ?? null;
}

function persistCurrentDraft() {
  if (!session) return { ok: true };
  sessionDrafts[session.type] = session;
  const result = draftStore.save(session);
  draftStatus = result.ok ? "Draft saved on this device." : "Draft could not be saved: " + result.error;
  const status = $("#draft-status");
  if (status) status.textContent = draftStatus;
  return result;
}

function loadSessionDrafts(workouts) {
  const loaded = draftStore.loadAll();
  if (!loaded.ok) {
    draftStatus = loaded.error + " A new draft will be created.";
    return {};
  }
  const drafts = loaded.drafts;
  for (const [type, draft] of Object.entries(drafts)) {
    if (workouts.some((workout) => workout.id === draft.id)) {
      delete drafts[type];
      draftStore.remove(type);
    }
  }
  return drafts;
}

function startSession(type = "Push", { fresh = false } = {}) {
  if (!fresh && sessionDrafts[type]) { session = sessionDrafts[type]; return; }
  const previousByName = Object.fromEntries(
    Object.keys(data.workouts.reduce((names, workout) => {
      for (const name of Object.keys(workout.exercises ?? {})) names[name] = true;
      return names;
    }, {})).map((name) => [name, previousExercise(name)])
  );
  const exercises = createPlannedExercises(type, previousByName);
  session = createWorkoutSession({ type, energy: "Average", exercises });
  sessionDrafts[type] = session;
}

function setNotice(message, isError = false) {
  notice = message;
  noticeIsError = isError;
  const target = $("#notice");
  if (target) {
    target.textContent = message;
    target.classList.toggle("error", isError);
  }
}

function weeklyActivity() {
  const days = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    const hit = data.workouts.some((workout) =>
      new Date(workout.performedAt).toDateString() === date.toDateString()
    );
    days.push(`<div class="week-day"><div class="week-dot ${hit ? "hit" : ""}"></div>${date.toLocaleDateString(undefined, { weekday: "narrow" })}</div>`);
  }
  return days.join("");
}

function renderExercise(exercise, index) {
  const previous = previousExercise(exercise.name);
  const lastLine = previous
    ? `Last: ${previous.sets.map((set) => set.weight + " kg × " + set.reps).join(" · ")}`
    : "No previous entry yet";
  const targetLine = `Target: ${exercise.repRange ?? "controlled reps"} · Rest: ${Math.floor((exercise.restSeconds ?? 90) / 60)}:${String((exercise.restSeconds ?? 90) % 60).padStart(2, "0")}`;
  const guidance = getExerciseGuidance(exercise.name);
  const alternatives = EXERCISE_SUBSTITUTIONS[exercise.name] ?? [];
  return `
    <article class="exercise" data-exercise-index="${index}">
      <div class="exercise-head">
        <div><div class="exercise-name">${escapeHtml(exercise.name)}</div><div class="exercise-hint">${escapeHtml(targetLine)}</div><div class="exercise-hint">${escapeHtml(lastLine)}</div></div>
        <span class="pill">${exercise.sets.length} SETS</span>
      </div>
      <details class="exercise-guidance">
        <summary>Setup & technique</summary>
        <p><strong>Setup:</strong> ${escapeHtml(guidance.setup)}</p>
        <ul>${guidance.cues.map((cue) => `<li>${escapeHtml(cue)}</li>`).join("")}</ul>
        <p><strong>Watch for:</strong> ${escapeHtml(guidance.watch)}</p>
      </details>
      ${alternatives.length ? `<div class="exercise-substitute">
        <select class="input substitute-select" aria-label="Alternative for ${escapeHtml(exercise.name)}">
          <option value="">Choose an alternative…</option>
          ${alternatives.map((item) => `<option value="${escapeHtml(item.name)}">${escapeHtml(item.name)}</option>`).join("")}
        </select>
        <button class="button" type="button" data-action="substitute-exercise">Use alternative</button>
      </div>` : ""}
      <label class="field-label">LOAD (KG) · REPS · SET TYPE</label>
      ${exercise.sets.map((set, setIndex) => `
        <div class="set-row" data-set-index="${setIndex}">
          <label>SET ${setIndex + 1}</label>
          <input class="input weight-input" type="number" min="0" step="0.5" inputmode="decimal" value="${set.weight}" aria-label="Weight for set ${setIndex + 1}">
          <input class="input reps-input" type="number" min="0" step="1" inputmode="numeric" placeholder="Reps" value="${set.reps ?? ""}" aria-label="Reps for set ${setIndex + 1}">
          <select class="input set-type-input" aria-label="Set type for set ${setIndex + 1}"><option value="working" ${set.type==="working"?"selected":""}>Work</option><option value="warmup" ${set.type==="warmup"?"selected":""}>Warm-up</option><option value="drop" ${set.type==="drop"?"selected":""}>Drop</option><option value="failure" ${set.type==="failure"?"selected":""}>Failure</option></select>
          <button class="set-done" type="button" data-action="toggle-set" aria-label="Mark set ${setIndex + 1} complete" aria-pressed="${set.completed}">${set.completed ? "✓" : "○"}</button>
          <button class="set-done" type="button" data-action="remove-set" aria-label="Remove set ${setIndex + 1}" ${exercise.sets.length <= 1 ? "disabled" : ""}>−</button>
        </div>
      `).join("")}
      <div class="exercise-set-actions">
        <button class="add-set" type="button" data-action="add-set">+ Add working set</button>
        <button class="add-set" type="button" data-action="add-warmup-set">+ Add warm-up</button>
      </div>
    </article>`;
}

function renderWorkout() {
  const summary = getWeeklySummary(data.workouts);
  return `
    <div class="page-head"><div><div class="eyebrow">YOUR TRAINING SPACE</div><h1>Workout<span style="color:var(--accent)">.</span></h1><p>Log what you actually complete. Your history should be accurate.</p></div></div>
    <div class="layout">
      <section class="stack">
        <div class="panel">
          <h2>Session</h2>
          <div class="segmented">${editingWorkoutId ? '<span class="muted">Saved workout type locked while editing</span>' : Object.keys(WORKOUT_PLAN).map((type) => `<button type="button" data-action="session-type" data-value="${type}" aria-pressed="${session.type === type}">${type}</button>`).join("")}</div>
          <div class="weekly-plan" aria-label="Weekly training schedule">${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day) => { const entry = Object.entries(WORKOUT_PLAN).find(([, plan]) => plan.day === day); const light = LIGHT_ACTIVITY_DAYS.includes(day); const selected = entry?.[0] === session.type; return `<div class="plan-day ${entry ? "training" : light ? "light-activity" : "recovery"} ${selected ? "selected" : ""}" ${selected ? 'aria-current="true"' : ""}><span class="plan-day-name">${day.slice(0, 3)}</span><strong>${entry ? entry[0] : light ? "Light activity" : "Recovery"}</strong><span class="plan-day-status">${selected ? "Selected" : entry ? "Training" : light ? "Optional" : "Rest day"}</span></div>`; }).join("")}</div>
          <p class="exercise-hint schedule-note">${editingWorkoutId ? "Editing historical workout" : "Selected session: " + (WORKOUT_PLAN[session.type]?.day ?? "Custom session") + " · " + session.type}</p>
          <label class="field-label">ENERGY TODAY</label>
          <div class="segmented">${["Good", "Average", "Low"].map((energy) => `<button type="button" data-action="session-energy" data-value="${energy}" aria-pressed="${session.energy === energy}">${energy}</button>`).join("")}</div>
          <p class="exercise-hint">${editingWorkoutId ? "Changes remain separate from history until you save them." : "Choose a focused session. Unfinished sessions are saved on this device and can be resumed after reopening LIFTLOG."}</p>
        </div>
        <div class="panel">
          <div class="row-between"><h2>Exercises</h2><span class="pill">${session.exercises.length} MOVEMENTS</span></div>
          ${session.exercises.map(renderExercise).join("")}
          <form id="add-exercise-form" class="inline" style="margin-top:14px">
            <input class="input" id="new-exercise-name" maxlength="80" placeholder="Add a custom exercise" aria-label="New exercise name">
            <button class="button" type="submit">Add</button>
          </form>
        </div>
        <div class="panel">
          <h2>Session notes</h2>
          <textarea id="session-notes" class="input" rows="3" placeholder="Technique notes, equipment changes, or how the session felt…">${escapeHtml(session.notes)}</textarea>
          <p class="exercise-hint" id="draft-status" role="status">${escapeHtml(draftStatus)}</p>
          <div class="row-between" style="gap:10px;margin-top:10px">
            <button class="button button-primary" id="save-workout" type="button" style="flex:1">${editingWorkoutId ? "Save changes" : "Save completed workout"}</button>
            <button class="button" type="button" data-action="${editingWorkoutId ? "cancel-edit" : "discard-session"}">${editingWorkoutId ? "Cancel editing" : "Discard draft"}</button>
          </div>
          <p class="notice ${noticeIsError ? "error" : ""}" id="notice">${escapeHtml(notice)}</p>
        </div>
      </section>
      <aside class="stack">
        <div class="panel"><div class="eyebrow">LAST 7 DAYS</div><h2 style="margin-top:5px">Training consistency</h2><div class="week">${weeklyActivity()}</div><div style="height:14px"></div><div class="stats"><div class="stat"><strong>${summary.sessions}</strong><span>SESSIONS</span></div><div class="stat"><strong>${Math.round(summary.totalVolume).toLocaleString()}</strong><span>KG VOLUME</span></div><div class="stat"><strong>${data.workouts.length}</strong><span>ALL TIME</span></div></div></div>
        <div class="panel"><h2>Logging rules</h2><p class="muted">A set only enters your saved history after you mark it complete. Unfinished entries stay out of your training totals.</p><p class="muted">Previous performance appears under each exercise to reduce unnecessary screen switching.</p></div>
      </aside>
    </div>`;
}

function chartLine(values,key,unit) {
  const width=640,height=190,pad=28,max=Math.max(1,...values.map(x=>x[key]||0));
  const pts=values.map((v,i)=>({x:values.length===1?width/2:pad+i*(width-pad*2)/(values.length-1),y:height-pad-(v[key]||0)/max*(height-pad*2),v:v[key]||0,label:v.label}));
  const path=pts.map((p,i)=>(i?"L ":"M ")+p.x+" "+p.y).join(" ");
  const dots=pts.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="4"><title>'+escapeHtml(p.label)+": "+Math.round(p.v).toLocaleString()+" "+escapeHtml(unit)+"</title></circle>").join("");
  const labels=pts.map(p=>'<text x="'+p.x+'" y="'+(height-5)+'" text-anchor="middle">'+escapeHtml(p.label)+"</text>").join("");
  return '<svg class="progress-chart" viewBox="0 0 '+width+" "+height+'" role="img" aria-label="'+escapeHtml(unit)+' trend chart"><path class="chart-grid" d="M '+pad+" "+(height-pad)+" H "+(width-pad)+" M "+pad+" "+pad+" H "+(width-pad)+'"/><path class="chart-line" d="'+path+'"/>'+dots+labels+"</svg>";
}
function chartBars(values,key,unit) {
  const max=Math.max(1,...values.map(x=>x[key]||0));
  return '<div class="bar-chart">'+values.map(v=>'<div class="bar-row"><span>'+escapeHtml(v.label)+'</span><div class="bar-track"><i style="width:'+Math.max(0,(v[key]||0)/max*100)+'%"></i></div><strong>'+Math.round(v[key]||0).toLocaleString()+" "+escapeHtml(unit)+'</strong></div>').join("")+"</div>";
}
function localDateInputValue(timestamp = Date.now()) {
  const date = new Date(timestamp);
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}

function renderBodyweightPanel() {
  const entries = data.bodyweightEntries.map((entry, index) => ({ ...entry, index })).sort((a, b) => b.recordedAt - a.recordedAt);
  const rows = entries.map((entry) => `
    <article class="history-item bodyweight-entry">
      <div><strong>${new Date(entry.recordedAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</strong><span class="bodyweight-value">${entry.kilograms.toFixed(1)} kg</span></div>
      <button class="button button-danger" type="button" data-action="delete-bodyweight" data-index="${entry.index}" aria-label="Delete body-weight entry from ${new Date(entry.recordedAt).toLocaleDateString()}">Delete</button>
    </article>`).join("");
  return `
    <section class="panel bodyweight-panel" aria-labelledby="bodyweight-heading">
      <div class="row-between"><h2 id="bodyweight-heading">Body-weight log</h2><span class="pill">OPTIONAL</span></div>
      <p class="muted">A private record you control. No targets, ratings, or weight-change prompts.</p>
      <form id="bodyweight-form" class="bodyweight-form">
        <div><label class="field-label" for="bodyweight-date">DATE</label><input class="input" id="bodyweight-date" name="date" type="date" value="${localDateInputValue()}" required></div>
        <div><label class="field-label" for="bodyweight-kg">WEIGHT (KG)</label><input class="input" id="bodyweight-kg" name="kilograms" type="number" min="0.1" step="0.1" inputmode="decimal" placeholder="e.g. 60.0" required></div>
        <button class="button button-primary" type="submit">Save entry</button>
      </form>
      <div class="bodyweight-history"><h3>Saved entries</h3>${rows || '<div class="empty">No body-weight entries saved. This log is entirely optional.</div>'}</div>
      <p class="notice" id="bodyweight-notice" role="status"></p>
    </section>`;
}

function renderProgress() {
  const days=progressRange==="monthly"?30:7, comparison=comparePeriods(data.workouts,Date.now(),days);
  const volume=progressRange==="monthly"?getMonthlySummaries(data.workouts,{months:6}):getVolumeTrend(data.workouts,{weeks:8});
  const monthly=getMonthlySummaries(data.workouts,{months:6}), names=getExerciseNames(data.workouts);
  if(!progressExercise||!names.includes(progressExercise)) progressExercise=names[0]||"";
  const history=progressExercise?getExerciseHistory(data.workouts,progressExercise):[];
  const strength=progressExercise?getStrengthTrend(data.workouts,progressExercise):[];
  const records=progressExercise?getExercisePersonalRecords(data.workouts,progressExercise):null;
  const groups=getMuscleGroupSummary(data.workouts,{days:30});
  const dateText=t=>new Date(t).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"});
  const pct=x=>x.percentChange===null?(x.current>0?"New activity":"—"):(x.percentChange>0?"+":"")+x.percentChange.toFixed(0)+"%";
  const recordText=x=>x?x.weight+" kg × "+x.reps+" · "+dateText(x.performedAt):"No logged record yet";
  const options=names.map(n=>'<option value="'+escapeHtml(n)+'" '+(n===progressExercise?"selected":"")+'>'+escapeHtml(n)+"</option>").join("");
  const rows=names.map(n=>{const entries=getExerciseHistory(data.workouts,n),latest=entries.at(-1),best=getExerciseBest(data.workouts,n);const set=latest?.sets.reduce((top,s)=>!top||s.weight*s.reps>top.weight*top.reps?s:top,null);return '<button class="exercise-progress-row '+(n===progressExercise?"selected":"")+'" type="button" data-action="select-progress-exercise" data-value="'+escapeHtml(n)+'"><span><strong>'+escapeHtml(n)+'</strong><small>'+entries.length+" logged sessions · latest "+(latest?dateText(latest.performedAt):"—")+'</small></span><span class="pill">'+(set?set.weight+" kg × "+set.reps:"No sets")+'</span><span class="muted">'+(best?"Best estimate "+best.bestEstimatedOneRepMax.toFixed(1)+" kg":"Estimate unavailable")+"</span></button>";}).join("");
  const volumeChart=volume.some(x=>x.volume>0)?chartLine(volume.map(x=>({label:x.label,volume:x.volume})),"volume","kg volume"):'<div class="empty">Log completed sets to build a volume trend.</div>';
  const strengthChart=strength.length>=2?chartLine(strength.map(x=>({label:new Date(x.performedAt).toLocaleDateString(undefined,{month:"short",day:"numeric"}),estimate:x.estimatedOneRepMax})),"estimate","estimated kg"):strength.length===1?'<p class="muted">One suitable session is logged. Another comparable session is needed to show a trend.</p>':'<p class="muted">Estimated strength trends need sets of 1–10 reps with a recorded load.</p>';
  const sessionHistoryRows=history.slice().reverse().map(entry=>'<div class="history-item"><strong>'+dateText(entry.performedAt)+'</strong><p>'+entry.sets.map(s=>s.weight+" kg × "+s.reps+" ("+escapeHtml(s.type)+")").join(" · ")+'</p><p>'+Math.round(entry.totalVolume).toLocaleString()+' kg logged volume</p></div>').join("");
  const recordGrid=records?'<div class="record-grid"><div><small>HEAVIEST LOGGED SET</small><strong>'+recordText(records.heaviest)+'</strong></div><div><small>MOST REPS IN ONE SET</small><strong>'+(records.mostReps?records.mostReps.reps+" reps · "+records.mostReps.weight+" kg · "+dateText(records.mostReps.performedAt):"No logged record yet")+'</strong></div><div><small>BEST ESTIMATED 1RM</small><strong>'+(records.bestEstimate?records.bestEstimate.value.toFixed(1)+" kg · "+dateText(records.bestEstimate.performedAt):"Not enough suitable data")+"</strong></div></div>":"";
  return '<div class="page-head"><div><div class="eyebrow">THE LONG GAME</div><h1>Progress<span style="color:var(--accent)">.</span></h1><p>Track patterns over time. Estimates are indicators, not tested maximums.</p></div></div>'+
  '<div class="panel progress-overview"><div class="row-between"><div><div class="eyebrow">'+(progressRange==="monthly"?"LAST 30 DAYS":"LAST 7 DAYS")+'</div><h2>Training summary</h2></div><div class="segmented"><button type="button" data-action="progress-range" data-value="weekly" aria-pressed="'+(progressRange==="weekly")+'">7 days</button><button type="button" data-action="progress-range" data-value="monthly" aria-pressed="'+(progressRange==="monthly")+'">30 days</button></div></div><div class="stats progress-stats"><div class="stat"><strong>'+comparison.current.sessions+'</strong><span>SESSIONS</span><small>'+pct(comparison.sessions)+' vs previous period</small></div><div class="stat"><strong>'+Math.round(comparison.current.totalVolume).toLocaleString()+'</strong><span>KG TOTAL VOLUME</span><small>'+pct(comparison.totalVolume)+' vs previous period</small></div><div class="stat"><strong>'+comparison.current.totalSets+'</strong><span>SETS LOGGED</span><small>'+pct(comparison.totalSets)+' vs previous period</small></div></div><p class="muted progress-footnote">Compared with the immediately preceding equal-length period. Volume is logged load × repetitions across all set types; it is not a direct measure of muscle growth.</p></div>'+
  '<div class="layout progress-layout"><section class="stack"><div class="panel"><div class="row-between"><h2>'+(progressRange==="monthly"?"Monthly volume":"Weekly volume")+'</h2><span class="pill">LAST '+(progressRange==="monthly"?"6 MONTHS":"8 WEEKS")+'</span></div>'+volumeChart+'</div>'+
  '<div class="panel"><div class="row-between"><h2>Exercise performance</h2><span class="pill">'+history.length+' SESSIONS</span></div>'+(names.length?'<label class="field-label" for="progress-exercise">SELECT EXERCISE</label><select class="input progress-select" id="progress-exercise">'+options+"</select>":'<div class="empty">Exercise trends will appear after your first saved workout.</div>')+strengthChart+recordGrid+'<div class="exercise-session-history"><h3>Session-by-session log</h3>'+(sessionHistoryRows||'<p class="muted">No saved sessions for this exercise yet.</p>')+"</div></div>"+
  '<div class="panel"><h2>Exercise history</h2>'+(rows||'<div class="empty">Your saved exercises will appear here.</div>')+"</div></section><aside class=\"stack\">"+
  '<div class="panel"><div class="row-between"><h2>Muscle-group activity</h2><span class="pill">30 DAYS</span></div>'+(groups.length?chartBars(groups.slice(0,10).map(x=>({label:x.group,sets:x.sets})),"sets","sets"):'<div class="empty">Muscle-group trends appear as you log exercises.</div>')+'<p class="muted progress-footnote">Groups use each exercise’s primary target. Unrecognised exercises are Unclassified; this is an estimate, not a precise measure of training stimulus.</p></div>'+
  '<div class="panel"><h2>Monthly consistency</h2>'+chartBars(monthly,"sessions","sessions")+"</div>"+
  '<div class="panel"><h2>All-time snapshot</h2><div class="stats"><div class="stat"><strong>'+data.workouts.length+'</strong><span>SESSIONS</span></div><div class="stat"><strong>'+Math.round(data.workouts.reduce((s,w)=>s+calculateWorkoutVolume(w),0)).toLocaleString()+'</strong><span>KG VOLUME</span></div><div class="stat"><strong>'+getWeeklySummary(data.workouts).sessions+'</strong><span>THIS WEEK</span></div></div><p class="muted progress-footnote">Body-weight history is not used to infer strength or training progress.</p></div></aside></div>'+renderBodyweightPanel();
}
function renderHistory() {
  const items = data.workouts.map((workout) => `
    <article class="history-item">
      <div class="row-between"><strong>${escapeHtml(workout.type)} · ${new Date(workout.performedAt).toLocaleDateString()}</strong><div class="row"><button class="button" type="button" data-action="edit-workout" data-id="${escapeHtml(workout.id)}">Edit</button><button class="button button-danger" type="button" data-action="delete-workout" data-id="${escapeHtml(workout.id)}">Delete</button></div></div>
      <p>${escapeHtml(workout.energy)} energy · ${Object.keys(workout.exercises).length} exercises · ${Math.round(calculateWorkoutVolume(workout)).toLocaleString()} kg volume</p>
      ${Object.entries(workout.exercises).map(([name, exercise]) => `<p>${escapeHtml(name)}: ${exercise.sets.map(set => set.weight + " kg × " + set.reps + " (" + set.type + ")").join(" · ")}</p>`).join("")}
      ${workout.notes ? `<p>${escapeHtml(workout.notes)}</p>` : ""}
    </article>`).join("");
  return `
    <div class="page-head"><div><div class="eyebrow">YOUR RECORD</div><h1>History<span style="color:var(--accent)">.</span></h1><p>Review completed sessions and manage your data.</p></div></div>
    <div class="layout"><section class="panel"><h2>Saved workouts</h2>${items || '<div class="empty">No saved workouts yet.</div>'}</section>
    <aside class="panel"><h2>Backup & restore</h2><p class="muted">Your completed workout history stays in this browser. JSON backups include saved workouts, not unfinished drafts; drafts remain on this device.</p><p class="muted">Export a backup before switching devices or clearing browser data.</p><button class="button button-primary" id="history-export" type="button" style="width:100%">Export backup</button><label class="field-label" for="restore-trigger">RESTORE BACKUP</label><button class="button" id="restore-trigger" type="button" style="width:100%">Choose JSON file</button><p class="notice ${restoreDetailsIsError ? "error" : ""}" id="restore-notice">${escapeHtml(restoreDetails)}</p></aside></div>`;
}

function render() {
  if (session && !editingWorkoutId) persistCurrentDraft();
  document.querySelectorAll("[data-page]").forEach((button) => {
    const isCurrentPage = button.dataset.page === page;
    button.classList.toggle("is-active", isCurrentPage);
    if (isCurrentPage) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  app.innerHTML = page === "workout" ? renderWorkout() : page === "progress" ? renderProgress() : renderHistory();
}

function saveWorkout() {
  const result = buildWorkoutRecord(session);
  if (!result.ok) { setNotice(result.error, true); return; }
  let workouts;
  if (editingWorkoutId) {
    if (!data.workouts.some((workout) => workout.id === editingWorkoutId)) {
      setNotice("This saved workout no longer exists. No changes were saved.", true);
      return;
    }
    workouts = data.workouts.map((workout) => workout.id === editingWorkoutId ? result.workout : workout);
  } else {
    workouts = [result.workout, ...data.workouts];
  }
  const saved = store.save({ ...data, workouts });
  if (!saved.ok) { setNotice("Could not save: " + saved.error, true); return; }
  data = { ...data, workouts };
  if (editingWorkoutId) {
    editingWorkoutId = null;
    session = preEditSession;
    preEditSession = null;
    page = preEditPage;
    notice = "Saved workout changes were saved.";
  } else {
    const completedType = session.type;
    const clearedDraft = draftStore.remove(completedType);
    delete sessionDrafts[completedType];
    startSession(completedType, { fresh: true });
    notice = clearedDraft.ok
      ? "Workout saved. Only completed sets were added to your history."
      : "Workout saved, but the old draft could not be cleared from this device. It will be ignored when you reopen LIFTLOG.";
  }
  noticeIsError = false;
  render();
}

function downloadBackup() {
  const result = store.exportBackup();
  if (!result.ok) {
    setNotice(result.error, true);
    return;
  }
  const url = URL.createObjectURL(new Blob([result.json], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `liftlog-backup-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function startTimer(durationSeconds = data.preferences.restSeconds) {
  restTimer = startRestTimer(createRestTimer(durationSeconds));
  $("#rest-bar").hidden = false;
  $("#rest-pause").textContent = "Pause";
  clearInterval(restInterval);
  restInterval = setInterval(updateTimerDisplay, 250);
  updateTimerDisplay();
}

function updateTimerDisplay() {
  const remaining = getRestTimeRemaining(restTimer);
  $("#rest-time").textContent = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  if (remaining <= 0) {
    restTimer = pauseRestTimer(restTimer);
    clearInterval(restInterval);
    $("#rest-bar").hidden = false;
    $("#rest-pause").textContent = "Restart";
    $("#rest-time").textContent = "Done";
  } else {
    $("#rest-pause").textContent = restTimer.status === "running" ? "Pause" : "Resume";
  }
}

document.addEventListener("click", (event) => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) {
    page = pageButton.dataset.page;
    render();
    return;
  }

  const actionButton = event.target.closest("[data-action]");
  if (actionButton) {
    const action = actionButton.dataset.action;
    const card = actionButton.closest("[data-exercise-index]");
    if (action === "progress-range") {
      progressRange = actionButton.dataset.value === "monthly" ? "monthly" : "weekly"; render();
    } else if (action === "select-progress-exercise") { progressExercise = actionButton.dataset.value; render();
    } else if (action === "session-type") {
      persistCurrentDraft();
      startSession(actionButton.dataset.value);
      render();
    } else if (action === "discard-session") {
      if (confirm("Discard this unfinished workout? This cannot be undone.")) {
        const discardedType = session.type;
        draftStore.remove(discardedType);
        delete sessionDrafts[discardedType];
        startSession(discardedType, { fresh: true });
        notice = "Unfinished workout discarded.";
        noticeIsError = false;
        render();
      }
    } else if (action === "substitute-exercise" && card) {
      const exercise = session.exercises[Number(card.dataset.exerciseIndex)];
      const selectedName = card.querySelector(".substitute-select")?.value;
      const alternative = (EXERCISE_SUBSTITUTIONS[exercise.name] ?? []).find((item) => item.name === selectedName);
      if (!alternative) {
        setNotice("Choose an alternative first.", true);
        return;
      }
      const hasCompleted = exercise.sets.some((set) => set.completed);
      const hasEntries = exercise.sets.some((set) => set.reps !== null || set.weight > 0) || Boolean(exercise.notes);
      if (!hasCompleted && hasEntries && !confirm("Replace this movement? Uncompleted entries and exercise notes will be reset. The alternative's previous performance will be prefilled if available.")) return;
      const previous = previousExercise(alternative.name);
      const sets = Array.from({ length: exercise.sets.length }, (_, index) => ({
        weight: previous?.sets?.[index]?.weight ?? 0,
        reps: previous?.sets?.[index]?.reps ?? null
      }));
      try {
        session = substituteExercise(session, exercise.name, { ...alternative, sets });
        notice = hasCompleted
          ? "Completed sets on the original movement are preserved. The alternative was added separately."
          : exercise.name + " replaced with " + alternative.name + ".";
        noticeIsError = false;
        render();
      } catch (error) {
        setNotice(error.message, true);
      }
    } else if (action === "session-energy") {
      session = updateSessionDetails(session, { energy: actionButton.dataset.value });
      render();
    } else if (card) {
      const exercise = session.exercises[Number(card.dataset.exerciseIndex)];
      const setRow = actionButton.closest("[data-set-index]");
      if (action === "add-set") session = addSet(session, exercise.name);
      if (action === "add-warmup-set") session = addSet(session, exercise.name, { type: "warmup", position: "start" });
      if (action === "remove-set") session = removeSet(session, exercise.name, Number(setRow.dataset.setIndex));
      if (action === "toggle-set") {
        try {
          const index = Number(setRow.dataset.setIndex);
          session = setSetCompleted(session, exercise.name, index, !exercise.sets[index].completed);
          if (session.exercises[Number(card.dataset.exerciseIndex)].sets[index].completed && index < exercise.sets.length - 1) startTimer(exercise.restSeconds ?? data.preferences.restSeconds);
        } catch (error) {
          setNotice(error.message, true);
          return;
        }
      }
      render();
    } else if (action === "edit-workout") {
      if (editingWorkoutId) return;
      const workout = data.workouts.find((item) => item.id === actionButton.dataset.id);
      if (!workout) { setNotice("That saved workout could not be found.", true); return; }
      try {
        preEditSession = session;
        preEditPage = page;
        editingWorkoutId = workout.id;
        session = createSessionFromWorkout(workout);
        page = "workout";
        notice = "Editing saved workout. Changes are not saved until you choose Save changes.";
        noticeIsError = false;
        render();
      } catch (error) {
        editingWorkoutId = null;
        preEditSession = null;
        setNotice(error.message, true);
      }
    } else if (action === "cancel-edit") {
      editingWorkoutId = null;
      session = preEditSession;
      preEditSession = null;
      page = preEditPage;
      notice = "Editing cancelled. Your saved workout was not changed.";
      noticeIsError = false;
      render();
    } else if (action === "delete-bodyweight") {
      const index = Number(actionButton.dataset.index);
      if (!Number.isInteger(index) || index < 0 || index >= data.bodyweightEntries.length) return;
      if (confirm("Delete this body-weight entry? This cannot be undone unless you have a backup.")) {
        const bodyweightEntries = data.bodyweightEntries.filter((_, entryIndex) => entryIndex !== index);
        const nextData = { ...data, bodyweightEntries };
        const saved = store.save(nextData);
        if (saved.ok) { data = nextData; render(); }
        else setNotice(saved.error, true);
      }
    } else if (action === "delete-workout") {
      if (confirm("Delete this workout? This cannot be undone unless you have a backup.")) {
        const nextData = { ...data, workouts: data.workouts.filter((workout) => workout.id !== actionButton.dataset.id) };
        const saved = store.save(nextData);
        if (saved.ok) { data = nextData; render(); }
        else setNotice(saved.error, true);
      }
    }
  }

  if (event.target.id === "save-workout") saveWorkout();
  if (event.target.id === "export-button" || event.target.id === "history-export") downloadBackup();
  if (event.target.id === "restore-trigger") $("#restore-file").click();
  if (event.target.id === "rest-skip") {
    clearInterval(restInterval);
    $("#rest-bar").hidden = true;
    restTimer = createRestTimer(restTimer.durationSeconds);
  }
  if (event.target.id === "rest-pause") {
    if (restTimer.status === "running") {
      restTimer = pauseRestTimer(restTimer);
      event.target.textContent = "Resume";
    } else {
      restTimer = startRestTimer(restTimer);
      event.target.textContent = "Pause";
      $("#rest-bar").hidden = false;
      clearInterval(restInterval);
      restInterval = setInterval(updateTimerDisplay, 250);
    }
    updateTimerDisplay();
  }
  if (event.target.id === "rest-add") {
    restTimer = addRestTime(restTimer, 15);
    $("#rest-bar").hidden = false;
    if (restTimer.status === "paused") $("#rest-pause").textContent = "Resume";
    if (restTimer.status === "running") {
      clearInterval(restInterval);
      restInterval = setInterval(updateTimerDisplay, 250);
    }
    updateTimerDisplay();
  }
});

document.addEventListener("input", (event) => {
  const card = event.target.closest("[data-exercise-index]");
  if (card) {
    const exercise = session.exercises[Number(card.dataset.exerciseIndex)];
    if (event.target.classList.contains("weight-input")) {
      const weight = Number(event.target.value), row = event.target.closest("[data-set-index]");
      if (Number.isFinite(weight) && weight >= 0) session = updateSetWeight(session, exercise.name, Number(row.dataset.setIndex), weight);
    }
    if (event.target.classList.contains("set-type-input")) {
      const row = event.target.closest("[data-set-index]");
      session = updateSetType(session, exercise.name, Number(row.dataset.setIndex), event.target.value);
    }
    if (event.target.classList.contains("reps-input")) {
      const row = event.target.closest("[data-set-index]");
      const value = event.target.value === "" ? null : Number(event.target.value);
      if (value === null || (Number.isInteger(value) && value >= 0)) {
        session = updateSetReps(session, exercise.name, Number(row.dataset.setIndex), value);
      }
    }
  }
  if (event.target.id === "session-notes") {
    session = updateSessionDetails(session, { notes: event.target.value });
  }
  if (card || event.target.id === "session-notes") persistCurrentDraft();
});

document.addEventListener("change", (event) => { if(event.target.id==="progress-exercise"){progressExercise=event.target.value;render();} });

document.addEventListener("submit", (event) => {
  if (event.target.id === "bodyweight-form") {
    event.preventDefault();
    const dateValue = $("#bodyweight-date").value;
    const kilograms = Number($("#bodyweight-kg").value);
    const [year, month, day] = dateValue.split("-").map(Number);
    const recordedAt = new Date(year, month - 1, day, 12, 0, 0, 0).getTime();
    const date = new Date(recordedAt);
    if (!dateValue || !Number.isFinite(recordedAt) || date.getFullYear() !== year ||
        date.getMonth() !== month - 1 || date.getDate() !== day ||
        !Number.isFinite(kilograms) || kilograms <= 0) {
      const notice = $("#bodyweight-notice");
      if (notice) notice.textContent = "Enter a valid date and a positive weight in kilograms.";
      return;
    }
    const nextData = { ...data, bodyweightEntries: [...data.bodyweightEntries, { recordedAt, kilograms }] };
    const saved = store.save(nextData);
    if (!saved.ok) {
      const notice = $("#bodyweight-notice");
      if (notice) notice.textContent = "Could not save: " + saved.error;
      return;
    }
    data = nextData;
    render();
    return;
  }
  if (event.target.id !== "add-exercise-form") return;
  event.preventDefault();
  const nameInput = $("#new-exercise-name");
  try {
    session = addExercise(session, { name: nameInput.value });
    render();
  } catch (error) {
    setNotice(error.message, true);
  }
});

$("#restore-file").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const result = store.restore(await file.text());
  const target = $("#restore-notice");
  if (result.ok) {
    data = result.data;
    sessionDrafts = loadSessionDrafts(data.workouts);
    startSession();
    page = "workout";
    notice = result.report?.warnings?.length
      ? "Backup restored with " + result.report.warnings.length + " item(s) skipped or adjusted. Review the restore details in History."
      : "Backup restored.";
    restoreDetails = result.report?.warnings?.join(" ") ?? "";
    restoreDetailsIsError = false;
    noticeIsError = false;
    render();
  } else {
    restoreDetails = [result.error, ...(result.details ?? [])].join(" ");
    restoreDetailsIsError = true;
    page = "history";
    render();
  }
  event.target.value = "";
});

const loaded = store.load();
if (!loaded.ok) {
  app.innerHTML = `<div class="panel"><h2>Stored data needs attention</h2><p class="muted">${escapeHtml(loaded.error)}</p><p class="muted">LIFTLOG did not overwrite the existing data. Keep a copy of your browser data and investigate before restoring anything.</p></div>`;
} else {
  data = loaded.data;
  if (loaded.report?.warnings?.length) {
    restoreDetails = loaded.report.warnings.join(" ");
    notice = "Existing workout data was migrated with " + loaded.report.warnings.length + " item(s) skipped or adjusted. Review the details in History.";
  } else if (loaded.migrated) {
    notice = "Your existing workout data was safely migrated.";
  }
  sessionDrafts = loadSessionDrafts(loaded.data.workouts);
  startSession();
  render();
}
