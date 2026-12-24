import { expect, type Page, test } from "@playwright/test";
import { type DemoRole, expectFitsAndIsAccessible, signInAs } from "./helpers";

const bell = (page: Page) => page.getByRole("button", { name: /^Notifications/ }).filter({ visible: true });
const panel = (page: Page) => page.getByRole("dialog", { name: "Notifications" });

async function openBell(page: Page) {
  await expect(async () => {
    await bell(page).click({ timeout: 1000 });
    await expect(panel(page)).toBeVisible({ timeout: 1000 });
  }).toPass();
}

test("the bell lists what is unread first and opens the item", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic");
  await expect(bell(page)).toHaveAccessibleName("Notifications, 3 unread");
  await openBell(page);
  await expect(panel(page).getByRole("listitem")).toHaveText([
    /Moose’s owner sent a message.*New/,
    /Moose’s intake is ready to approve.*New/,
    /Ziggy’s owner sent a message.*New/,
    /A follow-up for Ziggy is due.*hours ago$/,
  ]);
  await panel(page).getByRole("link", { name: /Ziggy’s owner/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Ziggy" })).toBeVisible();
  await expect(bell(page)).toHaveAccessibleName("Notifications, 2 unread");

  await openBell(page);
  await panel(page).getByRole("button", { name: "Mark all as read" }).click();
  await expect(panel(page).getByRole("status")).toBeFocused();
  await expect(panel(page).getByRole("status")).toHaveText("You have read everything.");
  await page.keyboard.press("Escape");
  await expect(bell(page)).toBeFocused();
  await expect(bell(page)).toHaveAccessibleName("Notifications, none unread");
});

test("opening the thing itself also clears its alert", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/messages");
  await expect(bell(page)).toHaveAccessibleName("Notifications, 3 unread");
  await expect(async () => {
    await page.getByRole("region", { name: "Conversations" }).getByRole("link", { name: /^Moose/ }).click();
    await expect(bell(page)).toHaveAccessibleName("Notifications, 2 unread", { timeout: 1000 });
  }).toPass();
});

test("a phone has the bell in the bar", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await signInAs(page, "vet");
  await page.goto("/clinic");
  await openBell(page);
  await expect(panel(page).getByRole("link", { name: /“Half-year checkup for young pets” needs your approval/ })).toBeVisible();
  await expectFitsAndIsAccessible(page, 375);
});

const KINDS: Record<DemoRole, { sees: string[]; not: string[] }> = {
  clinic_admin: { sees: ["Trial ending", "Payment for the plan failed", "Intake ready to approve"], not: ["Reminder protocol to approve"] },
  vet: { sees: ["Reminder protocol to approve", "VCPR expires soon"], not: ["Trial ending", "Payment for the plan failed"] },
  nurse: { sees: ["Intake ready to approve"], not: ["Reminder protocol to approve", "Trial ending", "Payment for the plan failed"] },
  front_desk: { sees: ["New message from an owner"], not: ["Intake ready to approve", "VCPR expires soon", "News on a referral"] },
};

for (const [role, { sees, not }] of Object.entries(KINDS)) {
  test(`${role} chooses alerts only for what this role may open`, async ({ page }) => {
    await signInAs(page, role as DemoRole);
    await page.goto("/clinic/settings/notifications");
    for (const kind of sees) await expect(page.getByRole("rowheader", { name: kind })).toBeVisible();
    for (const kind of not) await expect(page.getByRole("rowheader", { name: kind })).toHaveCount(0);
    await expect(page.getByText("Between 9 PM and 8 AM")).toBeVisible();
  });
}

test("the choice of alerts is kept in the form", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await signInAs(page, "front_desk");
  await page.goto("/clinic/settings/notifications");
  const email = page.getByRole("checkbox", { name: "New message from an owner Email" });
  await expect(email).not.toBeChecked();
  await expect(async () => {
    await email.check();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/^Done\./)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(email).toBeChecked();
  await expectFitsAndIsAccessible(page, 375);
});
