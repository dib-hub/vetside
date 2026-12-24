import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

const STAFF = { clinic_admin: 1, vet: 2, nurse: 4, front_desk: 5 };
export type DemoRole = keyof typeof STAFF;
export const DEMO_ROLES = Object.keys(STAFF) as DemoRole[];

/** Starts a test already signed in, on a plan of the demo. sign-in.spec.ts covers the real way in. */
export async function signInAs(page: Page, role: DemoRole, plan = "growth_trial") {
  const url = "http://localhost:3001";
  await page.context().addCookies([
    { name: "demo_staff", value: `20000000-0000-4000-8000-00000000000${STAFF[role]}`, url },
    { name: "demo_step", value: "signed_in", url },
    { name: "demo_plan", value: plan, url },
  ]);
}

export async function expectFitsAndIsAccessible(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
}
