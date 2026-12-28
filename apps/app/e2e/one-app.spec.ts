import AxeBuilder from "@axe-core/playwright";
import { expect, fitsScreen, open, test } from "./demo";
import type { Page } from "@playwright/test";

/** The way everyone comes in: the start page, an email address and the link. */
async function signIn(page: Page, email: string) {
  await page.goto("/");
  await expect(page).toHaveURL("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await page.getByRole("button", { name: "Open the sign-in link" }).click();
}
const typeCode = async (page: Page) => {
  await page.getByLabel("6-digit code").fill("123456");
  await page.keyboard.press("Enter");
};
const signedOut = (page: Page) => expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();

test("an owner signs in, stays in the owner app, and signs out", async ({ page }) => {
  await signIn(page, "maya@example.com");
  await expect(page.getByRole("heading", { level: 1, name: /Maya$/ })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL("/app");
  await page.goto("/admin/clinics");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.goto("/clinic/patients");
  await expect(page).toHaveURL("/app");
  await page.getByRole("link", { name: "More" }).click();
  await expect(page.getByText("Signed in as Maya Torres, maya@example.com.")).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await signedOut(page);
  await page.goBack();
  await signedOut(page);
  await page.goto("/app/pets");
  await signedOut(page);
});

test("a platform admin lands in admin and has no way into the other areas", async ({ page }) => {
  await signIn(page, "rowan@example.com");
  await expect(page).toHaveURL("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  for (const path of ["/app", "/app/pets", "/clinic", "/"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/admin");
  }
  await fitsScreen(page);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await signedOut(page);
});

test("staff land in the console, and signing in as someone else ends that session", async ({ page }) => {
  await signIn(page, "dana.whitfield@harborlane.example");
  await typeCode(page);
  await expect(page).toHaveURL("/clinic");
  await page.goto("/app/pets");
  await expect(page).toHaveURL("/clinic");
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill("sam@example.com");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await page.getByRole("button", { name: "Open the sign-in link" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Sam$/ })).toBeVisible();
  await page.goto("/clinic");
  await expect(page).toHaveURL("/app");
});

test("a new address starts an owner account and finds it again", async ({ page }) => {
  const email = `new.${Date.now()}@example.com`;
  await signIn(page, email);
  await expect(page).toHaveURL("/app/onboarding");
  await expect(page.getByText(`Signed in as ${email}.`)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByLabel("Your name").fill("Noor Haddad");
  await page.getByLabel("State or province").selectOption("US-CA");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Name your household" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await signedOut(page);
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: "Name your household" })).toBeVisible();
});

test("an owner who turned on an authenticator app is asked for its code, and the next person sees nothing of them", async ({ page }) => {
  const email = `code.${Date.now()}@example.com`;
  await signIn(page, email);
  await page.getByLabel("Your name").fill("Noor Haddad");
  await page.getByLabel("State or province").selectOption("US-CA");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Household name").fill("Haddad home");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Otis");
  await page.getByLabel("Kind of animal").selectOption("dog");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Before you start" })).toBeVisible();
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await page.getByRole("button", { name: "Finish" }).click();
  await page.getByRole("link", { name: "More" }).click();
  await page.getByRole("link", { name: /^Settings/ }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Noor Haddad");
  await page.getByRole("switch", { name: "Authenticator app" }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("switch", { name: "Authenticator app" })).toBeChecked();
  await page.getByRole("link", { name: "More" }).first().click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await signedOut(page);

  await page.getByLabel("Email", { exact: true }).fill("sam@example.com");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await page.getByRole("button", { name: "Open the sign-in link" }).click();
  await page.getByRole("link", { name: "More" }).click();
  await page.getByRole("link", { name: /^Settings/ }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Sam Torres");
  await page.getByRole("link", { name: "More" }).first().click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await signedOut(page);

  await signIn(page, email);
  await expect(page.getByText(`You are signing in as ${email}.`)).toBeVisible();
  await page.goto("/app/pets");
  await expect(page).toHaveURL("/sign-in/code");
  await typeCode(page);
  await expect(page).toHaveURL("/app");
});

test("other tabs follow when somebody signs out or someone else signs in", async ({ page, context }) => {
  await signIn(page, "sam@example.com");
  await expect(page).toHaveURL("/app");
  await open(page, "/app/settings");
  const other = await context.newPage();
  await open(other, "/app/more");
  await other.getByRole("button", { name: "Sign out", exact: true }).click();
  await signedOut(other);
  await signedOut(page);
  await signIn(other, "priya@example.com");
  await expect(other.getByRole("heading", { level: 1, name: "Care cards" })).toBeVisible();
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1, name: "Care cards" })).toBeVisible();
  await other.goto("/sign-in");
  await other.getByLabel("Email", { exact: true }).fill("rowan@example.com");
  await other.getByRole("button", { name: "Email me a link" }).click();
  await other.getByRole("button", { name: "Open the sign-in link" }).click();
  await expect(other).toHaveURL("/admin");
  await expect(page).toHaveURL("/admin"); // the sitter's tab no longer shows the care cards
});

test("a link opened while signed out leads back to its page, also through the code step", async ({ page }) => {
  await page.goto("/app/payments");
  await signedOut(page);
  await page.getByLabel("Email", { exact: true }).fill("sam@example.com");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await page.getByRole("button", { name: "Open the sign-in link" }).click();
  await expect(page).toHaveURL("/app/payments");
  await page.context().clearCookies();
  await page.goto("/clinic/patients");
  await page.getByLabel("Email", { exact: true }).fill("dana.whitfield@harborlane.example");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await page.getByRole("button", { name: "Open the sign-in link" }).click();
  await typeCode(page);
  await expect(page).toHaveURL("/clinic/patients");
  await page.context().clearCookies();
  await page.goto("/admin/rules"); // not for an owner, so the owner's own front page
  await page.getByLabel("Email", { exact: true }).fill("sam@example.com");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await page.getByRole("button", { name: "Open the sign-in link" }).click();
  await expect(page).toHaveURL("/app");
});

test("an invited sitter sees only the care cards and can sign out", async ({ page }) => {
  await page.goto("/invite/demo-household");
  await expect(page.getByRole("heading", { level: 1, name: "Look after Olive and Juniper" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "Accept invite" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Care cards" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await signedOut(page);
});

test("signing out everywhere signs this browser out too", async ({ page }) => {
  await signIn(page, "sam@example.com");
  await expect(page).toHaveURL("/app");
  await open(page, "/app/settings");
  await page.getByRole("button", { name: "Sign out everywhere" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out everywhere" }).click();
  await signedOut(page);
});
