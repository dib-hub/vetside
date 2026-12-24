import { expect, type Page, test } from "@playwright/test";
import { DEMO_ROLES, expectFitsAndIsAccessible, signInAs } from "./helpers";

const BILLING = "/clinic/settings/billing";
const ER_PARTNER = "/clinic/settings/er-partner";
const TEMPLATE = "/clinic/settings/templates/50000000-0000-4000-8000-000000000001";
const STAFF_PROFILE = "/clinic/settings/staff/20000000-0000-4000-8000-000000000002";
const CLINIC_PAGE = "/clinic/settings/clinic-page";
const READ_ONLY = "The console is read only until the plan is paid, so nothing can be changed here.";
const plan = (page: Page) => page.getByRole("region", { name: "Your plan", exact: true });
const notice = (page: Page) => page.getByRole("region", { name: "Plan notice" });
const demoState = (page: Page) => page.getByLabel("Show the console as");

for (const role of DEMO_ROLES) {
  if (role === "clinic_admin") continue;
  test(`${role} cannot open plan and billing`, async ({ page }) => {
    await signInAs(page, role);
    await page.goto(BILLING);
    await expect(page.getByRole("heading", { level: 1, name: "Your role can’t open Plan and billing" })).toBeVisible();
    await expect(demoState(page)).toHaveCount(0);
  });
}

test("the trial shows its days left, and the portal says it is not connected", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(BILLING);
  await expect(plan(page)).toContainText("GrowthTrial");
  await expect(plan(page)).toContainText("23 days left in your trial");
  await expect(plan(page)).toContainText("ends on February 6, 2027");
  await expect(plan(page)).toContainText("You have 2 locations: Mission and Oakland.");
  await expect(page.getByText("Price per location: [PLACEHOLDER]")).toHaveCount(2);
  await expect(notice(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Open the customer portal" }).click();
  await expect(plan(page).getByRole("status")).toHaveText("The customer portal is not connected in this demo.");
});

test("a change of plan is confirmed first, and closes what only Growth has", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(BILLING);
  const toStarter = page.getByRole("button", { name: "Change to Starter" });
  await toStarter.click();
  const dialog = page.getByRole("alertdialog", { name: "Change to Starter?" });
  await expect(dialog).toContainText("owners can no longer open your clinic page");
  await expect(dialog).toContainText("This also ends your trial");
  await expectFitsAndIsAccessible(page, 1280);
  await dialog.getByRole("button", { name: "Keep Growth" }).click();
  await expect(toStarter).toBeFocused();
  await expect(plan(page)).toContainText("Growth");

  await toStarter.click();
  await dialog.getByRole("button", { name: "Change to Starter" }).click();
  await expect(page.getByText("You are now on Starter.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Plans" })).toBeFocused();
  await expect(plan(page)).toContainText("StarterActive");
  await expect(demoState(page)).toHaveValue("starter");

  await page.goto(CLINIC_PAGE);
  await expect(page.getByRole("heading", { level: 2, name: "The clinic page is part of Growth" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("textbox")).toHaveCount(0);
  await page.goto("/clinic/follow-ups");
  await expect(page.getByRole("heading", { level: 1, name: "Follow-ups are part of Growth" })).toBeVisible();
  await page.goto("/clinic/referrals");
  await expect(page.getByRole("heading", { level: 1, name: "Referrals are part of Growth" })).toBeVisible();
  await page.goto("/clinic");
  await expect(page.getByRole("region", { name: "Needs attention" })).toContainText("unread message");
  await expect(page.getByRole("region", { name: "Needs attention" })).not.toContainText("follow-up");
  await expect(page.getByRole("region", { name: "Key numbers" })).not.toContainText("Care won back");
  await page.goto("/clinic/onboarding/publish");
  await expect(page.getByRole("heading", { level: 2, name: "The clinic page is part of Growth" })).toBeVisible();
  await page.getByRole("link", { name: "See plans" }).click();
  await page.getByRole("button", { name: "Change to Growth" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Change to Growth" }).click();
  await expect(plan(page)).toContainText("GrowthActive");
});

test("the demo can show every state of the plan", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(BILLING);
  await expect(async () => {
    await demoState(page).focus();
    await demoState(page).selectOption("Past due for 5 days");
    await expect(notice(page)).toBeVisible({ timeout: 3000 });
  }).toPass();
  await expect(page.getByText("The console now shows: Past due for 5 days.")).toBeVisible();
  await expect(demoState(page)).toBeFocused();
  await expect(notice(page)).toContainText("The console turns read only on January 23, 2027.");
  await expect(plan(page)).toContainText("Past due");
  await expect(page.getByText("You can change plans once the open payment is settled.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Change to/ })).toHaveCount(0);

  await demoState(page).selectOption("Growth, paid");
  await expect(plan(page)).toContainText("The plan renews on January 20, 2027.");
  await expect(notice(page)).toHaveCount(0);
});

test("a payment that is late for 5 days shows a notice to everyone and closes nothing", async ({ page }) => {
  await signInAs(page, "clinic_admin", "past_due_5");
  await page.goto("/clinic");
  await expect(notice(page).getByRole("link", { name: "Go to plan and billing" })).toHaveAttribute("href", BILLING);
  await page.goto(ER_PARTNER);
  await expect(page.getByRole("button", { name: "Save changes" })).toBeVisible();
  await expect(page.getByLabel("Hospital name")).toBeEnabled();

  await signInAs(page, "front_desk", "past_due_5");
  await page.goto("/clinic");
  await expect(notice(page)).toContainText("Ask a clinic admin to settle it.");
  await expect(notice(page).getByRole("link")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Check in/ }).first()).toBeVisible();
});

test("a payment that is late for 20 days makes the console read only, but not the billing", async ({ page }) => {
  test.slow();
  await signInAs(page, "clinic_admin", "past_due_20");
  await page.goto("/clinic");
  await expect(notice(page)).toContainText("The console is read only, because a payment has been open since December 25, 2026.");
  await expect(page.getByRole("button", { name: /^Check in/ })).toHaveCount(0);

  for (const url of [ER_PARTNER, TEMPLATE, STAFF_PROFILE, CLINIC_PAGE]) {
    await page.goto(url);
    await expect(page.getByText(READ_ONLY)).toBeVisible();
    await expect(page.getByRole("button", { name: /Save changes|Publish/ })).toHaveCount(0);
    for (const field of await page.getByRole("main").getByRole("textbox").all()) await expect(field).toBeDisabled();
    await expectFitsAndIsAccessible(page, 1280);
  }
  for (const url of ["/clinic/settings/staff", "/clinic/settings/imports", "/clinic/onboarding/er-partner"]) {
    await page.goto(url);
    await expect(page.getByText(READ_ONLY)).toBeVisible();
    await expect(page.getByRole("button", { name: /Send invite|Choose a file|Save and continue|^Continue$/ })).toHaveCount(0);
  }

  await signInAs(page, "vet", "past_due_20");
  await page.goto(STAFF_PROFILE);
  await expect(page.getByLabel("Full name")).toBeDisabled();
  const pearl = "/clinic/visits/30000000-0000-4000-8000-000000000008";
  for (const url of [`${pearl}/room`, "/clinic/reminders/new", `/clinic/estimates/new?visit=${pearl.slice(-36)}`]) {
    await page.goto(url);
    await expect(page.getByText(READ_ONLY).filter({ visible: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Let|^Create|^Send|^Save/ })).toHaveCount(0);
  }
  await signInAs(page, "clinic_admin", "past_due_20");

  // Reading goes on.
  await page.goto("/clinic/reports");
  await expect(page.getByRole("button", { name: "Export as CSV" })).toBeEnabled();
  await page.goto(BILLING);
  await expect(page.getByRole("button", { name: "Open the customer portal" })).toBeEnabled();
  await expect(async () => {
    await demoState(page).selectOption("Growth, on trial");
    await expect(notice(page)).toHaveCount(0, { timeout: 3000 });
  }).toPass();
});

for (const width of [1280, 768, 375]) {
  test(`plan and billing fit ${width}px and have no accessibility issues`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height: 800 });
    for (const state of ["growth_trial", "starter", "past_due_5", "past_due_20"]) {
      await signInAs(page, "clinic_admin", state);
      await page.goto(BILLING);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectFitsAndIsAccessible(page, width);
    }
  });
}

test("on Starter the setup ends without a clinic page", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(BILLING);
  await demoState(page).selectOption("starter");
  await expect(plan(page)).toContainText("Starter");
  await page.goto("/clinic/onboarding");
  await expect(page.getByText("6 of 8 steps done")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Publish/ })).toHaveCount(0);
  await page.getByRole("link", { name: /^Emergency partner/ }).click();
  await page.getByLabel("Hospital name").fill("Example Emergency Hospital");
  await page.getByLabel("Phone").fill("415 555 0190");
  await page.getByLabel("Address").fill("300 Example Road, San Francisco, CA 94110");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await page.getByRole("link", { name: "All steps" }).filter({ visible: true }).click();
  await page.getByRole("link", { name: /^Rules/ }).click();
  await page.getByRole("button", { name: "I have read these rules" }).click();
  await expect(page.getByText("8 of 8 steps done")).toBeVisible();

  await page.getByRole("link", { name: "Back to the console" }).click();
  await page.getByRole("navigation").getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Continue setup" }).filter({ visible: true })).toHaveCount(0);
});
