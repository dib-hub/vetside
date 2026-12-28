import { expect, type Page, test } from "@playwright/test";
import { expectFitsAndIsAccessible, signInAs } from "./helpers";

const queue = (page: Page) => page.getByRole("region", { name: "What goes out" });
const approval = (page: Page) => page.getByRole("region", { name: "Approval" });
const preview = (page: Page) => page.getByRole("region", { name: "Who gets this in the next 30 days" });
const DRAFT = "/clinic/reminders/d1000000-0000-4000-8000-000000000004";
const SENIOR = "/clinic/reminders/d1000000-0000-4000-8000-000000000003";

test("a reminder can be skipped and brought back", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/reminders");
  await expect(queue(page).getByRole("listitem")).toHaveCount(15);
  // Moose was skipped before.
  await expect(queue(page).getByRole("link", { name: "Moose" })).toHaveCount(0);

  await expect(async () => {
    await queue(page).getByRole("button", { name: "Skip the reminder for Tank, Recheck after a sick visit" }).click({ timeout: 1000 });
    await expect(queue(page).getByRole("listitem")).toHaveCount(14, { timeout: 1000 });
  }).toPass();
  await expect(queue(page).getByRole("status")).toHaveText("The reminder for Tank is skipped. 14 reminders");
  await expect(queue(page).getByRole("heading", { name: "What goes out" })).toBeFocused();

  await queue(page).getByLabel("Show").selectOption("Skipped");
  await expect(queue(page).getByRole("listitem")).toHaveCount(2);
  await expect(queue(page).getByRole("listitem").filter({ hasText: "Tank" })).toContainText("Skipped by Jo Lindqvist");
  await queue(page).getByRole("button", { name: "Bring back the reminder for Tank" }).click();
  await expect(queue(page).getByRole("listitem")).toHaveCount(1);
  await queue(page).getByLabel("Show").selectOption("Coming up");
  await expect(queue(page).getByRole("listitem")).toHaveCount(15);
  await queue(page).getByLabel("Show").selectOption("Sent");
  await expect(queue(page).getByRole("listitem")).toHaveCount(7);
  await expect(queue(page).getByRole("button")).toHaveCount(0);
});

test("a nurse drafts a protocol and sees who gets it, but cannot approve it", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/reminders/new");
  await expect(preview(page)).toContainText("Fill in who it is for");
  await expect(async () => {
    await page.getByRole("button", { name: "Save as draft" }).click();
    await expect(page.getByText("Give this protocol a name.")).toBeVisible({ timeout: 1000 });
  }).toPass();
  for (const error of ["Choose at least one species.", "Choose a vaccine.", "Enter 1 to 1825 days.", "Choose a template."]) {
    await expect(page.getByText(error)).toBeVisible();
  }

  await page.getByLabel("Name").fill("Check after the yearly exam");
  await page.getByLabel("Dog").check();
  await page.getByLabel("After a visit").check();
  await page.getByLabel("Type of visit").selectOption("Yearly exam");
  await page.getByLabel("Days after it").fill("10");
  await expect(preview(page).getByRole("listitem")).toHaveText([/Rocket.*Jan 22/, /Biscuit.*Jan 24/]);
  // Rocket is five years old, Biscuit is six.
  await page.getByLabel("Youngest").fill("72");
  await expect(preview(page).getByRole("listitem")).toHaveText([/Biscuit/]);
  await page.getByLabel("Oldest").fill("12");
  await expect(preview(page)).toContainText("No pet is due");
  await page.getByLabel("Template").selectOption("Checkup due");
  await expect(page.getByRole("region", { name: "What it says" })).toContainText("Pepper is due for a checkup");
  await page.getByRole("button", { name: "Save as draft" }).click();
  await expect(page.getByText("The oldest age cannot be below the youngest.")).toBeVisible();
  await page.getByLabel("Oldest").fill("");
  await page.getByRole("button", { name: "Save as draft" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Check after the yearly exam" })).toBeVisible();
  await expect(approval(page)).toContainText("Needs approval");
  await expect(approval(page)).toContainText("A vet must approve this protocol");
  await expect(approval(page).getByRole("button")).toHaveCount(0);

  await page.locator("main").getByRole("link", { name: "Reminders" }).filter({ visible: true }).click();
  await expect(page.getByRole("link", { name: /Check after the yearly exam.*10 days after “Yearly exam”/ })).toBeVisible();
  await page.getByRole("link", { name: "New protocol" }).click();
  await expect(page.getByLabel("Name").filter({ visible: true })).toHaveValue("");
});

test("a vet approves a protocol, and its reminders join the queue", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto(DRAFT);
  await expect(preview(page).getByRole("listitem")).toHaveText([/Saffron/]);
  await expect(async () => {
    await page.getByRole("button", { name: "Approve" }).click({ timeout: 1000 });
    await expect(approval(page).getByRole("heading")).toBeFocused({ timeout: 1000 });
  }).toPass();
  await expect(approval(page)).toContainText(/approved/i);
  await expect(approval(page)).toContainText("Dr. Anika Patel");
  await expect(approval(page).getByRole("status")).toHaveText("Approved. Reminders go out from now on.");

  await page.locator("main").getByRole("link", { name: "Reminders" }).click();
  await expect(queue(page).getByRole("listitem").filter({ hasText: "Half-year checkup" })).toContainText("Saffron");
});

test("a change to an approved protocol needs a new approval", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto(SENIOR);
  await expect(preview(page).getByRole("listitem")).toHaveCount(7);
  await expect(page.getByText("When you save a change, this protocol stops until a vet approves it again.")).toBeVisible();
  await expect(async () => {
    await page.getByRole("button", { name: "Pause" }).click({ timeout: 1000 });
    await expect(approval(page)).toContainText("Nothing goes out until you start it again.", { timeout: 1000 });
  }).toPass();
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(approval(page)).toContainText("Active");

  // A new name does not start the 180 days again.
  await page.getByLabel("Name").fill("Checkup for seniors");
  await expect(preview(page).getByRole("listitem")).toHaveCount(7);

  await page.getByLabel("Youngest").fill("96");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(approval(page)).toContainText("Needs approval");
  await expect(approval(page)).not.toContainText("Dr. Anika Patel");

  // An approval covers what is saved, not what is half typed.
  await page.getByLabel("Youngest").fill("100");
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(approval(page)).toContainText("Save your changes first, then approve them.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(approval(page)).toContainText("Active");
});

test("a nurse stops a protocol, but only a vet starts it again", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto(SENIOR);
  await expect(async () => {
    await page.getByRole("button", { name: "Pause" }).click({ timeout: 1000 });
    await expect(approval(page).getByRole("heading")).toBeFocused({ timeout: 1000 });
  }).toPass();
  await expect(approval(page)).toContainText("Nothing goes out until a vet starts it again.");
  await expect(page.getByRole("button", { name: "Start again" })).toHaveCount(0);

  // What was skipped does not come back while its protocol is paused.
  await page.locator("main").getByRole("link", { name: "Reminders" }).click();
  await queue(page).getByLabel("Show").selectOption("Skipped");
  await expect(queue(page).getByRole("listitem").filter({ hasText: "Moose" })).toBeVisible();
  await expect(queue(page).getByRole("button", { name: "Bring back the reminder for Moose" })).toHaveCount(0);
});

test("the front desk cannot open protocols, and an unknown one is not found", async ({ page }) => {
  await signInAs(page, "front_desk");
  for (const path of ["/clinic/reminders/new", DRAFT]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Your role can’t open");
  }
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/reminders/nope");
  await expect(page.getByRole("link", { name: "Back to Today" })).toBeVisible();
});

test("the reminder screens fit a phone and have no accessibility problems", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await signInAs(page, "clinic_admin");
  for (const path of ["/clinic/reminders", "/clinic/reminders/new", SENIOR]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    await expectFitsAndIsAccessible(page, 375);
  }
});
