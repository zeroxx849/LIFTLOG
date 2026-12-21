import test from "node:test";
import assert from "node:assert/strict";
import {
  createRestTimer, startRestTimer, pauseRestTimer, addRestTime, getRestTimeRemaining
} from "../src/features/workouts/rest-timer.js";

test("starts, counts down, and pauses using a supplied clock", () => {
  const timer = startRestTimer(createRestTimer(90), 1000);
  assert.equal(getRestTimeRemaining(timer, 11000), 80);
  const paused = pauseRestTimer(timer, 11000);
  assert.equal(paused.status, "paused");
  assert.equal(paused.remainingSeconds, 80);
});

test("adding time works while running and paused", () => {
  const running = startRestTimer(createRestTimer(60), 1000);
  const extended = addRestTime(running, 15);
  assert.equal(getRestTimeRemaining(extended, 1000), 75);
  const paused = addRestTime(pauseRestTimer(running, 11000), 15);
  assert.equal(paused.remainingSeconds, 65);
});

test("expired timers report zero and complete", () => {
  const running = startRestTimer(createRestTimer(5), 1000);
  assert.equal(getRestTimeRemaining(running, 7000), 0);
  assert.equal(pauseRestTimer(running, 7000).status, "complete");
});

test("rejects unreasonable timer durations", () => {
  assert.throws(() => createRestTimer(0), /between 1 and 3600/);
});
