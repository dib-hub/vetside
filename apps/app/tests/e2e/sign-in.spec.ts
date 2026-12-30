import { expect, type Page, test } from "@playwright/test";
import { expectFitsAndIsAccessible, signInAs } from "./helpers";

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

async function typeCode(page: Page, code: string) {
  await page.getByLabel("6-digit code").fill(code);
  await page.keyboard.press("Enter");
}

async function openLinkFor(page: Page, email: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(heading(page, "Check your email")).toBeFocused();
  await page.getByRole("button", { name: "Open the sign-in link" }).click();
}

test("a vet signs in with an email link and a code", async ({ page }) => {
  await openLinkFor(page, " Marcus.Reyes@harborlane.example");
  await expect(heading(page, "Enter your code")).toBeVisible();

  await typeCode(page, "12345");
  await expect(page.getByText("Type all 6 digits of the code.")).toBeVisible();
  await typeCode(page, "000000");
  await expect(page.getByText("That code did not work.")).toBeVisible();
  await expect(page.getByLabel("6-digit code")).toBeFocused();
  await expect(page.getByLabel("6-digit code")).toHaveValue("000000");

  await typeCode(page, "123 456");
  await expect(page).toHaveURL(/\/clinic$/);
  await expect(page.getByRole("button", { name: /^Account: Dr. Marcus Reyes/ }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Reports" })).toHaveCount(0);
});

test("a mistyped email is explained and kept", async ({ page }) => {
  await page.goto("/sign-in");
  const email = page.getByLabel("Email", { exact: true });
  await email.fill("dana.whitfield");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(email).toHaveAccessibleDescription("Enter an email address like name@clinic.com.");
  await expect(email).toBeFocused();
  await expect(email).toHaveValue("dana.whitfield");
});

test("an email typed before the page's script loads is not lost", async ({ page }) => {
  await page.route("**/_next/static/**/*.js", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  // The small inline script that keeps an early submit is at the end of the HTML; the delayed scripts are not waited for.
  await page.goto("/sign-in", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Email", { exact: true }).fill("dana.whitfield@harborlane.example");
  await page.keyboard.press("Enter");
  await expect(heading(page, "Check your email")).toBeVisible();
  await expect(page.getByText("If dana.whitfield@harborlane.example belongs to an account")).toBeVisible();
});

test("an unknown email gets the same answer as a known one, and its link starts an owner account", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill("nobody@harborlane.example");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("If nobody@harborlane.example belongs to an account")).toBeVisible();
  await page.getByRole("button", { name: "Send it again" }).click();
  await expect(page.getByText("Another link is on its way.")).toBeVisible();
  await page.getByRole("button", { name: "Use a different email" }).click();
  await expect(page.getByLabel("Email", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue("nobody@harborlane.example");
  await openLinkFor(page, "nobody@harborlane.example");
  await expect(page).toHaveURL(/\/app\/onboarding$/);
  await page.goto("/clinic");
  await expect(page).toHaveURL(/\/app\/onboarding$/); // a new owner never gets into the console
});

test("an invited nurse sets up two-step sign-in and reaches the console", async ({ page }) => {
  await page.goto("/invite/demo-open");
  await expect(heading(page, "Join Harbor Lane Veterinary")).toBeVisible();
  await page.getByLabel("Full name").fill(" ");
  await page.getByRole("button", { name: "Accept invite" }).click();
  await expect(page.getByText("Enter your name.")).toBeVisible();
  await page.getByLabel("Full name").fill("Riley Chen");
  await page.getByRole("button", { name: "Accept invite" }).click();

  await expect(heading(page, "Set up your sign-in code")).toBeVisible();
  await expect(page.getByRole("img", { name: /^QR code/ })).toBeVisible();
  await page.goto("/clinic");
  await expect(heading(page, "Set up your sign-in code")).toBeVisible();
  await typeCode(page, "123456");
  await expect(page.getByRole("button", { name: /^Account: Riley Chen/ }).filter({ visible: true })).toBeVisible();
});

test("closed invites say what to do next", async ({ page }) => {
  for (const token of ["demo-expired", "made-up-token"]) {
    await page.goto(`/invite/${token}`);
    await expect(heading(page, "This invite no longer works")).toBeVisible();
  }
  await page.goto("/invite/demo-accepted");
  await expect(heading(page, "This invite was already accepted")).toBeVisible();
});

test("an expired link leads back to the sign-in form", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: /^Dana Whitfield/ }).click();
  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "Open an expired link" }).click();
  await expect(heading(page, "This link has expired")).toBeVisible();
  await page.getByRole("link", { name: "Get a new link" }).click();
  await expect(heading(page, "Sign in")).toBeVisible();
});

test("a dropped connection is explained and keeps what was typed", async ({ page }) => {
  await page.goto("/sign-in");
  await page.route("**/sign-in", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  const email = page.getByLabel("Email", { exact: true });
  await email.fill("dana.whitfield@harborlane.example");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("That did not go through.")).toBeVisible();
  await expect(email).toHaveValue("dana.whitfield@harborlane.example");
  await page.unroute("**/sign-in");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(heading(page, "Check your email")).toBeVisible();
});

test("sign out can be reached on a phone held sideways", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 300 });
  await signInAs(page, "vet");
  await page.goto("/clinic");
  await page.getByRole("button", { name: /^Account:/ }).click();
  await page.keyboard.press("End");
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeFocused();
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(heading(page, "Sign in")).toBeVisible();
});

test("the console needs a finished sign-in", async ({ page }) => {
  await page.goto("/clinic/patients");
  await expect(heading(page, "Sign in")).toBeVisible();
  await page.goto("/sign-in/code");
  await expect(heading(page, "Sign in")).toBeVisible();

  await openLinkFor(page, "dana.whitfield@harborlane.example");
  await expect(heading(page, "Enter your code")).toBeVisible();
  await page.goto("/clinic");
  await expect(heading(page, "Enter your code")).toBeVisible();
});

test("signing out closes the console, also through the Back button", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic");
  await page.getByRole("link", { name: "Calendar" }).click();
  await expect(heading(page, "Calendar")).toBeVisible();
  await page.getByRole("button", { name: /^Account:/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(heading(page, "Sign in")).toBeVisible();

  await page.goBack();
  await expect(heading(page, "Sign in")).toBeVisible();
  await expect(page.getByRole("link", { name: "Pepper" })).toHaveCount(0);
});

/** The page shows its content before its script runs; time moved on before that would not count as idle. */
const idleLockStarted = (page: Page) =>
  expect.poll(() => page.evaluate(() => localStorage.getItem("last_activity"))).not.toBeNull();

test("the console warns, then locks after 30 minutes without use", async ({ page }) => {
  await signInAs(page, "vet");
  await page.clock.install();
  await page.goto("/clinic");
  await expect(page.getByRole("link", { name: "Pepper" })).toBeVisible();
  await idleLockStarted(page);

  await page.clock.fastForward("28:30");
  const warning = page.getByText(/^Nobody has used the console for a while/);
  await expect(warning).toBeVisible();
  await page.keyboard.press("Shift");
  await expect(warning).toHaveCount(0);

  await page.clock.fastForward("30:30");
  await expect(heading(page, "The console is locked")).toBeVisible();
  await page.goto("/clinic");
  await expect(heading(page, "The console is locked")).toBeVisible();
  await typeCode(page, "123456");
  await expect(heading(page, "Today")).toBeVisible();
});

test("locking one tab locks the others", async ({ page, context }) => {
  await signInAs(page, "vet");
  await context.clock.install();
  const other = await context.newPage();
  await other.goto("/clinic");
  await expect(other.getByRole("link", { name: "Pepper" })).toBeVisible();

  await page.goto("/clinic");
  await page.getByRole("button", { name: /^Account:/ }).click();
  await page.getByRole("menuitem", { name: "Lock the console" }).click();
  await expect(heading(page, "The console is locked")).toBeVisible();

  await context.clock.fastForward("00:16");
  await expect(heading(other, "The console is locked")).toBeVisible();
});

test("waking a sleeping laptop locks the console instead of keeping it open", async ({ page }) => {
  await signInAs(page, "vet");
  await page.clock.install();
  await page.goto("/clinic");
  await expect(page.getByRole("link", { name: "Pepper" })).toBeVisible();
  await idleLockStarted(page);
  // Moves the time on without running timers, as sleep does.
  await page.clock.setSystemTime(Date.now() + 31 * 60_000);
  await page.keyboard.press("Shift");
  await expect(heading(page, "The console is locked")).toBeVisible();
});

for (const width of [1280, 768, 375]) {
  test(`sign-in screens fit and are accessible at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/sign-in", "/expired", "/invite/demo-expired", "/invite/demo-open"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectFitsAndIsAccessible(page, width);
    }
    await page.getByRole("button", { name: "Accept invite" }).click();
    await expect(heading(page, "Set up your sign-in code")).toBeVisible();
    await expectFitsAndIsAccessible(page, width);

    await openLinkFor(page, "dana.whitfield@harborlane.example");
    await expect(heading(page, "Enter your code")).toBeVisible();
    await typeCode(page, "1");
    await expect(page.getByText("Type all 6 digits of the code.")).toBeVisible();
    await expectFitsAndIsAccessible(page, width);
  });
}
