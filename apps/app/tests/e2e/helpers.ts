import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

const STAFF = { clinic_admin: 1, vet: 2, nurse: 4, front_desk: 5 };
export type DemoRole = keyof typeof STAFF;
export const DEMO_ROLES = Object.keys(STAFF) as DemoRole[];

/** Starts a test already signed in, on a plan of the demo. sign-in.spec.ts covers the real way in. */
export async function signInAs(page: Page, role: DemoRole, plan = "growth_trial", staffNumber = STAFF[role]) {
  const url = "http://localhost:3001";
  await page.context().addCookies([
    { name: "demo_staff", value: `20000000-0000-4000-8000-00000000000${staffNumber}`, url },
    { name: "demo_step", value: "signed_in", url },
    { name: "demo_plan", value: plan, url },
  ]);
}

/** The second vet of the demo, Dr. Marcus Reyes. */
export const signInAsReyes = (page: Page) => signInAs(page, "vet", undefined, 3);

export async function expectFitsAndIsAccessible(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
}
