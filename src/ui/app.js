import { createBrowserStore } from "../storage/browser-store.js";
import {
  createWorkoutSession, updateSessionDetails, addExercise, updateSetWeight,
  updateSetReps, updateSetType, setSetCompleted, addSet, removeSet, buildWorkoutRecord
} from "../features/workouts/session.js";
import {
  createRestTimer, startRestTimer, pauseRestTimer, addRestTime, getRestTimeRemaining
} from "../features/workouts/rest-timer.js";
import { getWeeklySummary, calculateWorkoutVolume } from "../domain/training-metrics.js";

const $ = (selector) => document.querySelector(selector);
const app = $("#app");
const store = createBrowserStore();
const plans = {
  "Chest + Triceps": [
    { name: "Incline dumbbell press", sets: 2, reps: "8–12", restSeconds: 120 },
    { name: "Machine chest press", sets: 2, reps: "8–12", restSeconds: 120 },
    { name: "Cable chest fly", sets: 2, reps: "10–15", restSeconds: 90 },
    { name: "Rope triceps pushdown", sets: 2, reps: "10–15", restSeconds: 90 },
    { name: "Overhead cable triceps extension", sets: 2, reps: "10–15", restSeconds: 90 }
  ],
  "Back + Biceps": [
    { name: "Neutral-grip lat pulldown", sets: 2, reps: "8–12", restSeconds: 120 },
    { name: "Chest-supported row", sets: 2, reps: "8–12", restSeconds: 120 },
    { name: "Incline dumbbell curl", sets: 2, reps: "10–15", restSeconds: 90 },
    { name: "Rope hammer curl", sets: 2, reps: "10–15", restSeconds: 90 }
  ],
  "Quadriceps + Calves": [
    { name: "Smith machine squat", sets: 2, reps: "8–12", restSeconds: 150 },
    { name: "Leg extension", sets: 2, reps: "10–15", restSeconds: 90 },
    { name: "Standing calf raise", sets: 2, reps: "10–15", restSeconds: 90 },
    { name: "Seated calf raise", sets: 2, reps: "10–15", restSeconds: 90 }
  ],
  "Shoulders": [
    { name: "Seated dumbbell shoulder press", sets: 2, reps: "8–12", restSeconds: 120 },
    { name: "Cable lateral raise", sets: 2, reps: "10–15", restSeconds: 90 },
    { name: "Reverse pec deck", sets: 2, reps: "10–15", restSeconds: 90 }
  ],
  "Hamstrings + Glutes + Core": [
    { name: "Romanian deadlift", sets: 2, reps: "8–12", restSeconds: 150 },
    { name: "Seated leg curl", sets: 2, reps: "10–15", restSeconds: 90 },
    { name: "Dumbbell glute bridge", sets: 2, reps: "10–15", restSeconds: 90 },
    { name: "Forearm plank", sets: 2, reps: "15–30 sec", restSeconds: 60 }
  ]
};
const planDays = {
  "Chest + Triceps": "Sunday",
  "Back + Biceps": "Monday",
  "Quadriceps + Calves": "Tuesday",
  "Shoulders": "Thursday",
  "Hamstrings + Glutes + Core": "Friday"
};
let data = null;
let page = "workout";
let session = null;
let sessionDrafts = {};
let notice = "";
let noticeIsError = false;
let restTimer = createRestTimer(90);
let restInterval = null;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function previousExercise(name) {
  return data.workouts.find((workout) => workout.exercises?.[name])?.exercises[name] ?? null;
}

function startSession(type = "Chest + Triceps") {
  const exercises = plans[type].map((item) => {
    const previous = previousExercise(item.name);
    const sets = Array.from({ length: item.sets }, (_, index) => ({
      weight: previous?.sets[index]?.weight ?? 0,
      reps: previous?.sets[index]?.reps ?? null,
      type: "working"
    }));
    return { name: item.name, sets, repRange: item.reps, restSeconds: item.restSeconds };
  });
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
  return `
    <article class="exercise" data-exercise-index="${index}">
      <div class="exercise-head">
        <div><div class="exercise-name">${escapeHtml(exercise.name)}</div><div class="exercise-hint">${escapeHtml(targetLine)}</div><div class="exercise-hint">${escapeHtml(lastLine)}</div></div>
        <span class="pill">${exercise.sets.length} SETS</span>
      </div>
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
      <button class="add-set" type="button" data-action="add-set">+ Add set</button>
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
          <div class="segmented">${Object.keys(plans).map((type) => `<button type="button" data-action="session-type" data-value="${type}" aria-pressed="${session.type === type}">${type}</button>`).join("")}</div>
          <p class="exercise-hint">Weekly order: Sunday · Monday · Tuesday · Wednesday recovery · Thursday · Friday · Saturday recovery. Selected day: ${planDays[session.type]}.</p>
          <label class="field-label">ENERGY TODAY</label>
          <div class="segmented">${["Good", "Average", "Low"].map((energy) => `<button type="button" data-action="session-energy" data-value="${energy}" aria-pressed="${session.energy === energy}">${energy}</button>`).join("")}</div>
          <p class="exercise-hint">Choose a focused session. Unfinished drafts are kept when you switch between session types.</p>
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
          <button class="button button-primary" id="save-workout" type="button" style="width:100%;margin-top:12px">Save completed workout</button>
          <p class="notice ${noticeIsError ? "error" : ""}" id="notice">${escapeHtml(notice)}</p>
        </div>
      </section>
      <aside class="stack">
        <div class="panel"><div class="eyebrow">LAST 7 DAYS</div><h2 style="margin-top:5px">Training consistency</h2><div class="week">${weeklyActivity()}</div><div style="height:14px"></div><div class="stats"><div class="stat"><strong>${summary.sessions}</strong><span>SESSIONS</span></div><div class="stat"><strong>${Math.round(summary.totalVolume).toLocaleString()}</strong><span>KG VOLUME</span></div><div class="stat"><strong>${data.workouts.length}</strong><span>ALL TIME</span></div></div></div>
        <div class="panel"><h2>Logging rules</h2><p class="muted">A set only enters your saved history after you mark it complete. Unfinished entries stay out of your training totals.</p><p class="muted">Previous performance appears under each exercise to reduce unnecessary screen switching.</p></div>
      </aside>
    </div>`;
}

function renderProgress() {
  const summary = getWeeklySummary(data.workouts);
  const exerciseNames = [...new Set(data.workouts.flatMap((workout) => Object.keys(workout.exercises ?? {})))];
  const exerciseRows = exerciseNames.map((name) => {
    const entries = data.workouts.filter((workout) => workout.exercises?.[name]);
    const latest = entries[0].exercises[name];
    const best = entries.reduce((record, workout) => {
      const exercise = workout.exercises[name];
      const estimate = exercise.sets.reduce((best, set) => set.reps <= 10 && set.weight > 0 ? Math.max(best, set.weight * (1 + set.reps / 30)) : best, 0) || null;
      return estimate !== null && (!record || estimate > record.estimate) ? { estimate, date: workout.performedAt } : record;
    }, null);
    return `<div class="history-item"><div class="row-between"><strong>${escapeHtml(name)}</strong><span class="pill">${latest.sets.at(-1).weight} KG</span></div><p>Latest: ${latest.sets.map(set => set.weight + " kg × " + set.reps).join(" · ")} · ${entries.length} logged sessions</p><p>${best ? `Best estimated 1RM: ${best.estimate.toFixed(1)} kg` : "Not enough suitable data for an estimate"}</p></div>`;
  }).join("");
  return `
    <div class="page-head"><div><div class="eyebrow">THE LONG GAME</div><h1>Progress<span style="color:var(--accent)">.</span></h1><p>Useful trends, with estimates clearly labelled.</p></div></div>
    <div class="layout"><section class="panel"><h2>Exercise history</h2>${exerciseRows || '<div class="empty">Save a few workouts to start building your history.</div>'}</section>
    <aside class="stack"><div class="panel"><h2>This week</h2><div class="stats"><div class="stat"><strong>${summary.sessions}</strong><span>SESSIONS</span></div><div class="stat"><strong>${Math.round(summary.totalVolume).toLocaleString()}</strong><span>KG VOLUME</span></div><div class="stat"><strong>${Object.values(summary.byType).reduce((a,b)=>a+b,0)}</strong><span>LOGGED</span></div></div></div><div class="panel"><h2>About estimates</h2><p class="muted">Estimated one-rep max is a rough mathematical indicator from sets of 1–10 reps, not a tested maximum or a measure of overall fitness.</p></div></aside></div>`;
}

function renderHistory() {
  const items = data.workouts.map((workout) => `
    <article class="history-item">
      <div class="row-between"><strong>${escapeHtml(workout.type)} · ${new Date(workout.performedAt).toLocaleDateString()}</strong><button class="button button-danger" type="button" data-action="delete-workout" data-id="${escapeHtml(workout.id)}">Delete</button></div>
      <p>${escapeHtml(workout.energy)} energy · ${Object.keys(workout.exercises).length} exercises · ${Math.round(calculateWorkoutVolume(workout)).toLocaleString()} kg volume</p>
      ${Object.entries(workout.exercises).map(([name, exercise]) => `<p>${escapeHtml(name)}: ${exercise.sets.map(set => set.weight + " kg × " + set.reps + " (" + set.type + ")").join(" · ")}</p>`).join("")}
      ${workout.notes ? `<p>${escapeHtml(workout.notes)}</p>` : ""}
    </article>`).join("");
  return `
    <div class="page-head"><div><div class="eyebrow">YOUR RECORD</div><h1>History<span style="color:var(--accent)">.</span></h1><p>Review completed sessions and manage your data.</p></div></div>
    <div class="layout"><section class="panel"><h2>Saved workouts</h2>${items || '<div class="empty">No saved workouts yet.</div>'}</section>
    <aside class="panel"><h2>Backup & restore</h2><p class="muted">Your data stays in this browser. Export a JSON backup before switching devices or clearing browser data.</p><button class="button button-primary" id="history-export" type="button" style="width:100%">Export backup</button><label class="field-label" for="restore-trigger">RESTORE BACKUP</label><button class="button" id="restore-trigger" type="button" style="width:100%">Choose JSON file</button><p class="notice" id="restore-notice"></p></aside></div>`;
}

function render() {
  if (session) sessionDrafts[session.type] = session;
  document.querySelectorAll("[data-page]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.page === page);
  });
  app.innerHTML = page === "workout" ? renderWorkout() : page === "progress" ? renderProgress() : renderHistory();
}

function saveWorkout() {
  const result = buildWorkoutRecord(session);
  if (!result.ok) {
    setNotice(result.error, true);
    return;
  }
  const nextData = { ...data, workouts: [result.workout, ...data.workouts] };
  const saved = store.save(nextData);
  if (!saved.ok) {
    setNotice(`Could not save: ${saved.error}`, true);
    return;
  }
  data = nextData;
  startSession(session.type);
  notice = "Workout saved. Only completed sets were added to your history.";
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
    $("#rest-bar").hidden = true;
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
    if (action === "session-type") {
      sessionDrafts[session.type] = session;
      const nextType = actionButton.dataset.value;
      if (sessionDrafts[nextType]) session = sessionDrafts[nextType];
      else startSession(nextType);
      render();
    } else if (action === "session-energy") {
      session = updateSessionDetails(session, { energy: actionButton.dataset.value });
      render();
    } else if (card) {
      const exercise = session.exercises[Number(card.dataset.exerciseIndex)];
      const setRow = actionButton.closest("[data-set-index]");
      if (action === "add-set") session = addSet(session, exercise.name);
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
    }
    updateTimerDisplay();
  }
  if (event.target.id === "rest-add") {
    restTimer = addRestTime(restTimer, 15);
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
});

document.addEventListener("submit", (event) => {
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
    startSession();
    page = "workout";
    notice = "Backup restored.";
    noticeIsError = false;
    render();
  } else if (target) {
    target.textContent = result.error;
    target.classList.add("error");
  }
  event.target.value = "";
});

const loaded = store.load();
if (!loaded.ok) {
  app.innerHTML = `<div class="panel"><h2>Stored data needs attention</h2><p class="muted">${escapeHtml(loaded.error)}</p><p class="muted">LIFTLOG did not overwrite the existing data. Keep a copy of your browser data and investigate before restoring anything.</p></div>`;
} else {
  data = loaded.data;
  startSession();
  render();
}
