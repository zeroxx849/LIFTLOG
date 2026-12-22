import { test, expect } from "@playwright/test";

test("root release candidate loads the rebuild app and has root-scoped install metadata", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page).toHaveTitle(/LIFTLOG/);
  await expect(page.getByRole("heading", { name: /Workout/ })).toBeVisible();
  await expect(page.locator(".exercise").first()).toBeVisible();

  const metadata = await page.evaluate(async () => {
    const response = await fetch("./manifest.json");
    const manifest = await response.json();
    return {
      manifestOk: response.ok,
      scope: manifest.scope,
      startUrl: manifest.start_url,
      icon: manifest.icons?.[0]?.src,
      stylesheet: [...document.styleSheets].some((sheet) => sheet.href?.endsWith("/src/ui/styles.css"))
    };
  });
  expect(metadata).toEqual({
    manifestOk: true,
    scope: "./",
    startUrl: "./",
    icon: "./icons/icon.svg",
    stylesheet: true
  });
  expect(errors).toEqual([]);
});

test("root service worker replaces its legacy cache without losing migrated history and relaunches offline", async ({ page, context }) => {
  await page.addInitScript(async () => {
    if (!sessionStorage.getItem("liftlog-test-legacy-cache-seeded")) {
      await caches.open("liftlog-shell-v1");
      localStorage.setItem("liftlog-v3", JSON.stringify({
        schemaVersion: 3,
        rest: 60,
        log: [{
          id: "legacy-root",
          t: 1700000000000,
          type: "Legs",
          energy: "Average",
          ex: { Squat: { w: 40, r: [8] } },
          note: "migration safety fixture"
        }],
        bodyweight: []
      }));
      sessionStorage.setItem("liftlog-test-legacy-cache-seeded", "1");
    }
  });
  await page.goto("/");
  await page.waitForFunction(async () => {
    if (!("serviceWorker" in navigator)) return false;
    const registration = await navigator.serviceWorker.ready;
    return Boolean(registration.active);
  });
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  const state = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const cacheNames = await caches.keys();
    const migrated = JSON.parse(localStorage.getItem("liftlog-v5") || "null");
    return {
      scope: new URL(registration.scope).pathname,
      state: registration.active?.state,
      hasNewCache: cacheNames.includes("liftlog-root-shell-v1"),
      hasLegacyCache: cacheNames.includes("liftlog-shell-v1"),
      hasLegacyStorage: Boolean(localStorage.getItem("liftlog-v3")),
      migratedWorkoutCount: migrated?.workouts?.length ?? 0,
      migratedExercise: Object.keys(migrated?.workouts?.[0]?.exercises ?? {})[0] ?? null
    };
  });
  expect(state).toEqual({
    scope: "/",
    state: "activated",
    hasNewCache: true,
    hasLegacyCache: false,
    hasLegacyStorage: true,
    migratedWorkoutCount: 1,
    migratedExercise: "Squat"
  });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Workout/ })).toBeVisible();
  await expect(page.locator(".exercise").first()).toBeVisible();
  await context.setOffline(false);
});

test("preview service worker keeps its narrower scope alongside the root candidate", async ({ page }) => {
  await page.goto("/preview/");
  await page.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.getRegistration("/preview/");
    return Boolean(registration?.active &&
      navigator.serviceWorker.controller?.scriptURL.endsWith("/preview/service-worker.js"));
  });
  const scope = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration("/preview/");
    return new URL(registration.scope).pathname;
  });
  expect(scope).toBe("/preview/");
});
