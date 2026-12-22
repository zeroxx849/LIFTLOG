import { test, expect } from "@playwright/test";

test("optional body-weight entries save, persist, and delete without affecting workouts", async ({ page }) => {
  await page.goto("/preview/");
  await page.getByRole("button", { name: "Progress" }).click();

  await expect(page.getByRole("heading", { name: "Body-weight log" })).toBeVisible();
  await page.locator("#bodyweight-date").fill("2026-12-20");
  await page.locator("#bodyweight-kg").fill("62.4");
  await page.getByRole("button", { name: "Save entry" }).click();

  await expect(page.getByText("62.4 kg")).toBeVisible();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("liftlog-v5")));
  expect(stored.bodyweightEntries).toEqual([{ recordedAt: new Date(2026, 11, 20, 12).getTime(), kilograms: 62.4 }]);
  expect(stored.workouts).toEqual([]);

  await page.reload();
  await page.getByRole("button", { name: "Progress" }).click();
  await expect(page.getByText("62.4 kg")).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await page.locator('[data-action="delete-bodyweight"]').click();
  await expect(page.getByText("No body-weight entries saved. This log is entirely optional.")).toBeVisible();

  const afterDelete = await page.evaluate(() => JSON.parse(localStorage.getItem("liftlog-v5")));
  expect(afterDelete.bodyweightEntries).toEqual([]);
  expect(afterDelete.workouts).toEqual([]);
});

test("body-weight history survives a v5 backup restore", async ({ page }) => {
  await page.goto("/preview/");
  const backup = {
    schemaVersion: 5,
    preferences: { restSeconds: 90 },
    workouts: [],
    bodyweightEntries: [
      { recordedAt: new Date(2026, 11, 18, 12).getTime(), kilograms: 61.8 },
      { recordedAt: new Date(2026, 11, 20, 12).getTime(), kilograms: 62.4 }
    ]
  };
  await page.locator("#restore-file").setInputFiles({
    name: "liftlog-v5-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup))
  });

  await page.getByRole("button", { name: "Progress" }).click();
  const entries = page.locator(".bodyweight-entry");
  await expect(entries).toHaveCount(2);
  await expect(entries.first()).toContainText("62.4 kg");
  await expect(entries.nth(1)).toContainText("61.8 kg");

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("liftlog-v5")));
  expect(stored.bodyweightEntries).toEqual(backup.bodyweightEntries);
});
