export function createRestTimer(durationSeconds = 90) {
  if (!Number.isInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 3600) {
    throw new Error("Timer duration must be between 1 and 3600 seconds.");
  }
  return { durationSeconds, remainingSeconds: durationSeconds, status: "idle", endsAt: null };
}

export function startRestTimer(timer, now = Date.now()) {
  if (timer.status === "running") return timer;
  const remainingSeconds = timer.status === "complete" || timer.remainingSeconds <= 0
    ? timer.durationSeconds : timer.remainingSeconds;
  return { ...timer, remainingSeconds, status: "running", endsAt: now + remainingSeconds * 1000 };
}

export function pauseRestTimer(timer, now = Date.now()) {
  if (timer.status !== "running") return timer;
  const remainingSeconds = Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
  return {
    ...timer,
    remainingSeconds,
    status: remainingSeconds === 0 ? "complete" : "paused",
    endsAt: null
  };
}

export function addRestTime(timer, seconds, now = Date.now()) {
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 600) {
    throw new Error("Added time must be between 1 and 600 seconds.");
  }
  if (timer.status === "running") {
    return { ...timer, endsAt: timer.endsAt + seconds * 1000 };
  }
  return {
    ...timer,
    remainingSeconds: timer.remainingSeconds + seconds,
    status: timer.status === "complete" ? "paused" : timer.status
  };
}

export function getRestTimeRemaining(timer, now = Date.now()) {
  if (timer.status !== "running") return timer.remainingSeconds;
  return Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
}
