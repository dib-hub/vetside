import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const SCREENS = {
  Today: "/clinic",
  Calendar: "/clinic/calendar",
  Intake: "/clinic/intake",
  Patients: "/clinic/patients",
  "VCPR tracker": "/clinic/vcpr",
  "Follow-ups": "/clinic/follow-ups",
  Referrals: "/clinic/referrals",
  Reminders: "/clinic/reminders",
  Messages: "/clinic/messages",
  Reports: "/clinic/reports",
  Settings: "/clinic/settings",
};

// Written out from the access table in docs/clinic-plan.md, not read from the code under test.
const CLOSED_TO: Record<string, string[]> = {
  clinic_admin: [],
  vet: ["Reports"],
  nurse: ["Reports"],
  front_desk: ["Intake", "VCPR tracker", "Referrals", "Reminders", "Reports"],
};

async function signInAs(page: Page, role: string) {
  await page.context().addCookies([{ name: "demo_role", value: role, url: "http://localhost:3001" }]);
}

for (const [role, closed] of Object.entries(CLOSED_TO)) {
  test(`${role} sees and opens only permitted screens`, async ({ page }) => {
    await signInAs(page, role);
    await page.goto("/clinic");
    const open = Object.keys(SCREENS).filter((name) => !closed.includes(name));
    await expect(page.getByRole("navigation", { name: "Clinic console" }).getByRole("link")).toHaveText(open);

    for (const [name, url] of Object.entries(SCREENS)) {
      await page.goto(url);
      const refusal = page.getByRole("heading", { name: `Your role can’t open ${name}` });
      if (closed.includes(name)) await expect(refusal).toBeVisible();
      else {
        await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
        await expect(refusal).toHaveCount(0);
      }
    }
  });
}

test("switching role from the account menu changes the sidebar", async ({ page }) => {
  await page.goto("/clinic/reports");
  await page.getByRole("button", { name: /^Account: Dana Whitfield/ }).click();
  await page.getByRole("menuitemradio", { name: "Front desk" }).click();
  await expect(page.getByRole("heading", { name: "Your role can’t open Reports" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Account: Sam Okafor/ })).toBeFocused();
});

test("front desk checks a patient in, and filtering keeps the change", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto("/clinic");
  const waiting = page.getByRole("region", { name: /^Waiting room/ });
  await expect(waiting.getByRole("listitem")).toHaveCount(2);

  await page.getByRole("button", { name: "Check in Pepper" }).click();
  await expect(waiting.getByRole("link", { name: "Pepper" })).toBeFocused();
  await expect(page.getByText("Pepper is checked in and in the waiting room.")).toBeAttached();

  await page.getByLabel("Location").selectOption("Oakland");
  await expect(page).toHaveURL(/location=/);
  await expect(waiting.getByRole("link", { name: "Pepper" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Moose" })).toHaveCount(0);
});

test("a clinic admin cannot check patients in", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic");
  await expect(page.getByRole("link", { name: "Pepper" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Check in/ })).toHaveCount(0);
});

test("filters with no visits offer a way back", async ({ page }) => {
  await page.goto("/clinic");
  await page.getByLabel("Vet", { exact: true }).selectOption("Dr. Anika Patel");
  await page.getByLabel("Location").selectOption("Oakland");
  await expect(page.getByRole("status").first()).toHaveText("0 visits shown");
  await page.getByRole("button", { name: "Show all visits" }).click();
  await expect(page.getByLabel("Vet", { exact: true })).toBeFocused();
  await expect(page.getByRole("link", { name: "Pepper" })).toBeVisible();
  await expect(page).toHaveURL(/\/clinic$/);
});

test("only a vet is told about summaries to approve", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic");
  await expect(page.getByRole("link", { name: "2 intakes to approve" })).toBeVisible();
  await expect(page.getByRole("link", { name: /summaries to approve/ })).toHaveCount(0);
});

test("a video visit shows the owner's time when their zone differs", async ({ page }) => {
  await page.goto("/clinic");
  const willow = page.getByRole("article").filter({ hasText: "Willow" });
  await expect(willow).toContainText("1:30 PM PST");
  await expect(willow).toContainText("2:30 PM MST for the owner");
});

test("an unknown console address keeps the console around the not-found page", async ({ page }) => {
  await page.goto("/clinic/nothing-here");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Clinic console" })).toBeVisible();
});

for (const width of [1280, 768, 375]) {
  test(`Today fits and is accessible at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await signInAs(page, "vet");
    await page.goto("/clinic");
    await expect(page.getByRole("link", { name: "Pepper" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    if (width < 1024) {
      await page.getByRole("button", { name: "Open menu" }).click();
      const menu = page.getByRole("dialog");
      await menu.getByRole("link", { name: "Calendar" }).click();
      await expect(page.getByRole("heading", { name: "Calendar is not built yet" })).toBeVisible();
      await expect(menu).toHaveCount(0);
    }
  });
}
