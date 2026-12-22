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

test("root service worker is root-scoped and the root app relaunches offline", async ({ page, context }) => {
  await page.goto("/");
  await page.waitForFunction(() => "serviceWorker" in navigator);
  await page.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.ready;
    return Boolean(registration.active);
  });
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  const registration = await page.evaluate(async () => {
    const active = await navigator.serviceWorker.ready;
    return { scope: new URL(active.scope).pathname, state: active.active?.state };
  });
  expect(registration.scope).toBe("/");
  expect(registration.state).toBe("activated");

  await page.waitForFunction(async () => (await caches.keys()).includes("liftlog-root-shell-v1"));
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Workout/ })).toBeVisible();
  await expect(page.locator(".exercise").first()).toBeVisible();
  await context.setOffline(false);
});

test("preview service worker keeps its narrower scope alongside the root candidate", async ({ page }) => {
  await page.goto("/preview/");
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  const scope = await page.evaluate(async () => new URL((await navigator.serviceWorker.ready).scope).pathname);
  expect(scope).toBe("/preview/");
});
