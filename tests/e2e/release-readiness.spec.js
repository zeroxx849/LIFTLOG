import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";

test("mobile workout workflow stays within viewport and exposes guidance", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  const errors=[]; page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/preview/");
  await expect(page.getByRole("heading",{name:/Workout/})).toBeVisible();
  const first=page.locator(".exercise").first();
  await first.locator("details.exercise-guidance summary").click();
  await expect(first.locator("details.exercise-guidance")).toContainText("Setup:");
  await expect(first.locator("details.exercise-guidance")).toContainText("Watch for:");
  await first.locator('[data-action="add-warmup-set"]').click();
  await expect(first.locator(".set-row").first().locator(".set-type-input")).toHaveValue("warmup");
  const dimensions=await page.evaluate(()=>({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth}));
  expect(dimensions.scrollWidth).toBe(dimensions.width);
  expect(errors).toEqual([]);
});

test("completed workout persists through reload and appears in history", async ({ page }) => {
  const errors=[]; page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/preview/");
  const first=page.locator(".exercise").first();
  await first.locator(".reps-input").first().fill("8");
  await first.locator('[data-action="toggle-set"]').first().click();
  await page.locator("#save-workout").click();
  await expect(page.locator("#notice")).toContainText("Workout saved");
  await page.reload();
  await page.locator('[data-page="history"]').click();
  await expect(page.locator(".history-item")).toHaveCount(1);
  await expect(page.locator(".history-item")).toContainText("Incline dumbbell press");
  expect(errors).toEqual([]);
});

test("restores a versioned v3 backup and surfaces migration warnings", async ({ page }) => {
  await page.goto("/preview/");
  const backup={schemaVersion:3,rest:60,log:[{
    id:"legacy-one",t:1700000000000,type:"Legs",energy:"Average",
    ex:{Squat:{w:40,r:[8,null,8]}},note:""
  }],bodyweight:[]};
  await page.locator("#restore-file").setInputFiles({
    name:"legacy-backup.json",mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify(backup))
  });
  await expect(page.locator("#notice")).toContainText("Backup restored with");
  await page.locator('[data-page="history"]').click();
  await expect(page.locator(".history-item")).toHaveCount(1);
  await expect(page.locator(".history-item")).toContainText("Squat");
  await page.locator('[data-action="edit-workout"]').click();
  await expect(page.locator("#save-workout")).toHaveText("Save changes");
  await expect(page.locator(".exercise").first()).toContainText("Squat");
  await page.locator('[data-action="cancel-edit"]').click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("liftlog-v5")));
  expect(saved.schemaVersion).toBe(5);
  expect(saved.workouts[0].exercises.Squat.sets).toHaveLength(2);
});

test("preview installs a scoped service worker and remains usable offline", async ({ page, context }) => {
  await page.goto("/preview/");
  await page.waitForFunction(()=>"serviceWorker" in navigator && navigator.serviceWorker.controller);
  const registration=await page.evaluate(async()=>{
    const active=await navigator.serviceWorker.ready;
    return {scope:active.scope,state:active.active?.state};
  });
  expect(registration.scope).toContain("/preview/");
  expect(registration.state).toBe("activated");
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading",{name:/Workout/})).toBeVisible();
  await expect(page.locator(".exercise").first()).toBeVisible();
  await context.setOffline(false);
});

test("editing history updates one saved workout and cancel discards changes", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/preview/");
  const first=page.locator(".exercise").first();
  await first.locator(".reps-input").first().fill("8");
  await first.locator('[data-action="toggle-set"]').first().click();
  await page.locator("#save-workout").click();
  await page.locator('[data-page="history"]').click();

  await page.locator('[data-action="edit-workout"]').click();
  await expect(page.locator("#save-workout")).toHaveText("Save changes");
  await page.locator(".exercise").first().locator(".weight-input").first().fill("10");
  await page.locator(".exercise").first().locator(".reps-input").first().fill("10");
  await page.locator("#save-workout").click();
  await expect(page.locator(".history-item")).toContainText("10 kg × 10");

  await page.locator('[data-action="edit-workout"]').click();
  await page.locator(".exercise").first().locator(".reps-input").first().fill("5");
  await page.locator('[data-action="cancel-edit"]').click();
  await expect(page.locator(".history-item")).toContainText("10 kg × 10");
  await expect(page.locator(".history-item")).not.toContainText("10 kg × 5");
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("liftlog-v5")));
  expect(saved.workouts).toHaveLength(1);
  expect(saved.workouts[0].exercises["Incline dumbbell press"].sets[0].reps).toBe(10);
});

test("restores a v4 backup with boundary preferences and reports isolated bad entries", async ({ page }) => {
  await page.goto("/preview/");
  const backup={
    schemaVersion:4,
    preferences:{restSeconds:900},
    workouts:[{
      id:"v4-one",performedAt:1700000000000,type:"Legs",energy:"Good",notes:"",
      exercises:{Squat:{weight:40,reps:[8,8,null]}}
    }],
    bodyweightEntries:[{recordedAt:1700000000001,kilograms:60},{recordedAt:-1,kilograms:55}]
  };
  await page.locator("#restore-file").setInputFiles({
    name:"v4-backup.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(backup))
  });
  await expect(page.locator("#notice")).toContainText("Backup restored with");
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("liftlog-v5")));
  expect(saved.preferences.restSeconds).toBe(600);
  expect(saved.workouts).toHaveLength(1);
  expect(saved.workouts[0].exercises.Squat.sets).toHaveLength(2);
  expect(saved.bodyweightEntries).toHaveLength(1);
  await page.locator('[data-page="history"]').click();
  await expect(page.locator("#restore-notice")).toContainText("rest preference");
});

test("failed backup restore is visible and leaves current history untouched", async ({ page }) => {
  await page.goto("/preview/");
  const first=page.locator(".exercise").first();
  await first.locator(".reps-input").first().fill("8");
  await first.locator('[data-action="toggle-set"]').first().click();
  await page.locator("#save-workout").click();
  const invalid={schemaVersion:3,log:[{t:-1,type:"Push",ex:{}}],bodyweight:[]};
  await page.locator("#restore-file").setInputFiles({
    name:"unrecoverable.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(invalid))
  });
  await expect(page.locator("#restore-notice")).toContainText("No recoverable records");
  await expect(page.locator(".history-item")).toHaveCount(1);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("liftlog-v5")));
  expect(saved.workouts).toHaveLength(1);
});

test("primary screens have no automated WCAG 2.1 A/AA violations", async ({ page }) => {
  await page.goto("/preview/");
  for (const name of ["Workout","Progress","History"]) {
    if (name !== "Workout") await page.locator('[data-page="' + name.toLowerCase() + '"]').click();
    const results=await new AxeBuilder({page})
      .withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"])
      .analyze();
    expect(results.violations, name + " accessibility violations").toEqual([]);
  }
});

test("primary navigation identifies the current page and supports keyboard activation", async ({ page }) => {
  await page.goto("/preview/");
  const workout = page.locator('[data-page="workout"]');
  const progress = page.locator('[data-page="progress"]');
  const history = page.locator('[data-page="history"]');

  await expect(workout).toHaveAttribute("aria-current", "page");
  await progress.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: /Progress/ })).toBeVisible();
  await expect(progress).toHaveAttribute("aria-current", "page");
  await expect(workout).not.toHaveAttribute("aria-current");

  await history.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: /History/ })).toBeVisible();
  await expect(history).toHaveAttribute("aria-current", "page");
});

test("keyboard focus remains visible on links and exercise selectors", async ({ page }) => {
  await page.goto("/preview/");
  await page.keyboard.press("Tab");
  const brand = page.locator(".brand");
  await expect(brand).toBeFocused();
  const linkOutline = await brand.evaluate((element) => getComputedStyle(element).outlineStyle);
  expect(linkOutline).not.toBe("none");

  const selector = page.locator(".substitute-select").first();
  await selector.focus();
  const selectOutline = await selector.evaluate((element) => getComputedStyle(element).outlineStyle);
  expect(selectOutline).not.toBe("none");
});
