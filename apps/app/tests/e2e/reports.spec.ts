import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { DEMO_ROLES, expectFitsAndIsAccessible, signInAs } from "./helpers";

const REPORTS = "/clinic/reports";
const tiles = (page: Page) => page.getByRole("region", { name: "Key numbers" }).locator("dl > div");
const period = (page: Page, name: string) => page.getByRole("navigation", { name: "Period" }).getByRole("link", { name });

for (const role of DEMO_ROLES) {
  if (role === "clinic_admin") continue;
  test(`${role} cannot open reports`, async ({ page }) => {
    await signInAs(page, role);
    await page.goto(REPORTS);
    await expect(page.getByRole("heading", { level: 1, name: "Your role can’t open Reports" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Export as CSV" })).toHaveCount(0);
  });
}

test("reports show the same numbers as Today", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic");
  const today = Object.fromEntries(
    await tiles(page).evaluateAll((all) =>
      all.map((tile) => [tile.querySelector("dt")?.textContent, tile.querySelector("dd")?.textContent]),
    ),
  );
  await page.goto(REPORTS);
  for (const name of [
    "No-show rate",
    "Video visits completed",
    "Intakes approved unedited",
    "Reminders that led to a booking",
  ]) {
    await expect(tiles(page).filter({ hasText: name }).locator("dd").first()).toHaveText(today[name] ?? "missing");
  }
  await page.goto(`${REPORTS}?range=month`);
  await expect(tiles(page).filter({ hasText: "Care won back" }).locator("dd").first()).toHaveText(today["Care won back"] ?? "missing");
  await expect(tiles(page).filter({ hasText: "Care won back" })).toContainText("5 follow-ups closed and paid");
});

test("the period is chosen by a link or by dates, and stays in the address", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(REPORTS);
  const shown = page.getByRole("main").getByRole("status").filter({ hasText: " to " });
  await expect(shown).toHaveText("Dec 16, 2026 to Jan 14, 2027");
  await expect(period(page, "Last 30 days")).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("heading", { name: "77 completed visits, by week" })).toBeVisible();

  await period(page, "Last 7 days").focus();
  await page.keyboard.press("Enter");
  await expect(shown).toHaveText("Jan 8, 2027 to Jan 14, 2027");
  await expect(period(page, "Last 7 days")).toBeFocused();
  await expect(page.getByLabel("From")).toHaveValue("2027-01-08");
  await expect(page.getByRole("heading", { name: /completed visits, by day$/ })).toBeVisible();

  const to = page.getByLabel("To", { exact: true });
  await page.getByLabel("From").fill("2027-01-12");
  await to.fill("2027-01-11");
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(to).toBeFocused();
  await expect(to).toHaveAccessibleDescription(
    "Choose two days between Oct 1, 2026 and Jan 14, 2027, the earlier one first.",
  );

  // The mistake is in the first day when that one lies outside the report.
  await page.getByLabel("From").fill("2026-09-30");
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(page.getByLabel("From")).toBeFocused();
  await expect(page.getByLabel("From")).toHaveAttribute("aria-invalid", "true");
  await expect(to).not.toHaveAttribute("aria-invalid");

  await page.getByLabel("From").fill("2027-01-11");
  await to.fill("2027-01-13");
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(shown).toHaveText("Jan 11, 2027 to Jan 13, 2027");
  await expect(page.getByRole("button", { name: "Show", exact: true })).toBeFocused();
  // The calendar shows the same ten visits as completed on these days.
  await expect(page.getByRole("heading", { name: "10 completed visits, by day" })).toBeVisible();
  await page.reload();
  await expect(shown).toHaveText("Jan 11, 2027 to Jan 13, 2027");

  await page.goto(`${REPORTS}?from=2027-01-13&to=2026-01-01`);
  await expect(shown).toHaveText("Dec 16, 2026 to Jan 14, 2027");
});

test("a period without visits says so, and leads back to one with visits", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(`${REPORTS}?from=2027-01-10&to=2027-01-10`);
  await expect(page.getByRole("heading", { name: "No completed visits in this period" })).toBeVisible();
  await expect(tiles(page).filter({ hasText: "No-show rate" })).toContainText("No data");
  await expectFitsAndIsAccessible(page, 1280);
  await page.getByRole("link", { name: "Show the last 30 days" }).click();
  await expect(page.getByRole("heading", { name: "77 completed visits, by week" })).toBeVisible();
});

test("every chart is also a table", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(REPORTS);
  const vets = page.getByRole("region", { name: "Completed visits by vet" });
  await vets.getByText("Show as a table").click();
  const rows = vets.getByRole("table").getByRole("row");
  await expect(rows.first()).toHaveText("VetVideoIn clinicTotal");
  const [patel, reyes] = await Promise.all(
    ["Dr. Anika Patel", "Dr. Marcus Reyes"].map(async (name) =>
      (await rows.filter({ hasText: name }).getByRole("cell").allTextContents()).map(Number),
    ),
  );
  expect(patel[0] + reyes[0]).toBe(40);
  expect(patel[1] + reyes[1]).toBe(37);
  expect(patel[2] + reyes[2]).toBe(77);
});

test("the export holds what is shown", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(`${REPORTS}?range=month`);
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export as CSV" }).click();
  const file = await saved;
  expect(file.suggestedFilename()).toBe("reports-2027-01-01-to-2027-01-14.csv");
  await expect(page.getByText("reports-2027-01-01-to-2027-01-14.csv is ready.")).toBeVisible();
  const lines = (await readFile(await file.path(), "utf8")).split("\r\n");
  expect(lines[0]).toBe("\uFEFFMeasure,Group,From,To,Value");
  expect(lines).toContain("Care won back (USD),,2027-01-01,2027-01-14,4860.00");
  expect(lines).toContain("Completed visits by day,In clinic,2027-01-11,2027-01-11,3");
  expect(lines.at(-1)).toBe("");
});

test("Starter shows what Growth adds instead of reports", async ({ page }) => {
  await signInAs(page, "clinic_admin", "starter");
  await page.goto(REPORTS);
  await expect(page.getByRole("heading", { level: 1, name: "Reports are part of Growth" })).toBeVisible();
  await expect(page.getByText("No-show rate")).toHaveCount(0);
  await expectFitsAndIsAccessible(page, 1280);
  await page.getByRole("link", { name: "See plans" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Plan and billing" })).toBeVisible();
});

for (const width of [1280, 768, 375]) {
  test(`reports fit ${width}px and have no accessibility issues`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await signInAs(page, "clinic_admin");
    for (const range of ["7d", "30d", "90d"]) {
      await page.goto(`${REPORTS}?range=${range}`);
      await expect(page.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
      for (const table of await page.getByText("Show as a table").all()) await table.click();
      await page.getByText("How these numbers are counted").click();
      await expectFitsAndIsAccessible(page, width);
    }
  });
}
