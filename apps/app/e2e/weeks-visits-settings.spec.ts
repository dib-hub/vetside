import AxeBuilder from "@axe-core/playwright";
import { expect, fitsScreen, open, test } from "./demo";
import { PET } from "../lib/sample-ids";

test("the calendar moves between weeks with the arrows and a sideways scroll", async ({ page, demo }) => {
  await demo("full");
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/app");
  const calendar = page.getByRole("region", { name: "Your weeks" });
  const [before, after] = ["Week before", "Week after"].map((name) => calendar.getByRole("button", { name }));
  await expect(before).toBeDisabled();
  await after.click();
  await expect(calendar.getByRole("heading", { name: "Next week" })).toBeVisible();
  await expect(calendar.getByRole("button", { name: /Nothing booked/ })).toHaveCount(7);
  await after.click();
  await after.click();
  await expect(calendar.getByRole("heading", { name: "In 3 weeks" })).toBeVisible();
  await expect(after).toBeDisabled();
  await calendar.getByRole("button", { name: "Back to today" }).click();
  await expect(calendar.getByRole("link", { name: "Join video visit" })).toBeVisible();
  await calendar.getByRole("button", { name: /Nothing booked/ }).first().hover();
  await page.mouse.wheel(120, 0);
  await expect(calendar.getByRole("heading", { name: "Next week" })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await fitsScreen(page);
});

test("Visits leads with the next one, and every row opens its visit", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/visits");
  const next = page.getByRole("region", { name: "Next visit" });
  await expect(next).toContainText("Video visit for Olive");
  await expect(next.getByRole("link", { name: "Join video visit" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Video visit for Olive/ })).toHaveCount(1); // not listed a second time
  await page.getByRole("link", { name: /Clinic exam for Olive.*Completed/ }).click();
  await expect(page).toHaveURL(/\/app\/visits\/.+/);
});

test("the Settings menu jumps to a part, and leaving asks about changes that aren't saved", async ({ page, demo }) => {
  await demo("full");
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/app/settings");
  await page.getByLabel("Name", { exact: true }).fill("Maya Rivers");
  await expect(page.getByText("You have changes that aren't saved.")).toBeVisible();
  const menu = page.getByRole("navigation", { name: "Settings menu" });
  await menu.getByRole("link", { name: "Your data" }).click(); // no question, this stays on the page
  await expect(menu.getByRole("link", { name: "Your data" })).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("button", { name: "Delete account" })).toBeInViewport();
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("link", { name: "Pets", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/settings/);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.locator("form").getByText("Saved.", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Pets", exact: true }).click();
  await expect(page).toHaveURL("/app/pets");
});

test("the calendar, Visits, Settings and a pet's page have no accessibility problems", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app");
  await page.getByRole("button", { name: "Week after" }).click();
  await expect(page.locator("div:has(> section > button[aria-expanded])")).toHaveCSS("opacity", "1"); // colours are measured after the fade
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  for (const path of ["/app/visits", "/app/settings", `/app/pets/${PET.olive}`]) {
    await open(page, path);
    await fitsScreen(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});
