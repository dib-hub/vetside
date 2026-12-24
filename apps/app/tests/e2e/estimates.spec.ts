import { expect, type Page, test } from "@playwright/test";
import { expectFitsAndIsAccessible, signInAs } from "./helpers";

const estimate = (number: number) => `/clinic/estimates/c0000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const visit = (number: number) => `30000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const patient = (number: number) => `70000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const NEW_FOR_HAZEL = `/clinic/estimates/new?visit=${visit(4)}`;
const DRAFT = estimate(1);
const main = (page: Page) => page.getByRole("main");
const line = (page: Page, number: number) => main(page).getByRole("group", { name: `Line ${number}` });
// Next keeps a page that was left in memory, out of sight.
const deposit = (page: Page) => page.getByLabel("Deposit").filter({ visible: true });
const total = (page: Page) => main(page).getByRole("paragraph").filter({ hasText: /^Total/ });

test("a vet builds, saves and sends an estimate, which then cannot change", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto(NEW_FOR_HAZEL);
  await expect(page.getByRole("heading", { level: 1, name: "New estimate for Hazel" })).toBeVisible();
  await page.getByRole("button", { name: "Send estimate" }).click();
  await expect(page.getByText("Add at least one line.")).toBeVisible();

  await page.getByLabel("Start from a service").selectOption("Video visit, $65.00");
  await page.getByRole("button", { name: "Add service" }).click();
  await expect(line(page, 1).getByLabel("Description")).toBeFocused();
  await expect(line(page, 1).getByLabel("Description")).toHaveValue("Video visit");
  await expect(total(page)).toHaveText("Total$65.00");

  await page.getByRole("button", { name: "Add a line" }).click();
  await deposit(page).fill("100");
  await page.getByRole("button", { name: "Send estimate" }).click();
  await expect(line(page, 2).getByLabel("Description")).toBeFocused();
  await expect(line(page, 2).getByLabel("Description")).toHaveAccessibleDescription("Say what this line is for.");
  await line(page, 2).getByLabel("Description").fill("Pain relief, 5 days");
  await line(page, 2).getByLabel("Quantity").fill("2");
  await line(page, 2).getByLabel("Price for one (USD)").fill("12.35");
  await expect(line(page, 2)).toContainText("Line total: $24.70");
  await expect(total(page)).toHaveText("Total$89.70");

  await page.getByRole("button", { name: "Send estimate" }).click();
  await expect(deposit(page)).toBeFocused();
  await expect(deposit(page)).toHaveAccessibleDescription(/The deposit cannot be more than the total/);
  await deposit(page).fill("40");
  await page.getByRole("button", { name: "Save draft" }).click();

  await expect(page).toHaveURL(/\/clinic\/estimates\/[0-9a-f-]{36}#status$/);
  await expect(page.locator("#status:visible")).toBeFocused();
  await expect(page.locator("#status:visible")).toContainText("Chris Nakamura cannot see it yet.");
  await deposit(page).fill("50");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved.")).toBeVisible();

  await page.getByRole("button", { name: "Send estimate" }).click();
  const question = page.getByRole("alertdialog");
  await expect(question).toContainText("The total is $89.70, with a deposit of $50.00.");
  await question.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByRole("button", { name: "Send estimate" })).toBeFocused();
  await page.getByRole("button", { name: "Send estimate" }).click();
  await question.getByRole("button", { name: "Send estimate" }).click();
  await expect(page.locator("#status:visible")).toBeFocused();
  await expect(page.locator("#status:visible")).toContainText(
    "Sent to Chris Nakamura on Jan 14, 2027. They can accept it until Feb 13, 2027.",
  );
  await expect(main(page).getByRole("textbox")).toHaveCount(0);

  // The builder is still in memory. It starts empty again and lists the one that was sent.
  await page.getByRole("link", { name: "Hazel’s visit" }).click();
  await page.getByRole("link", { name: "Create estimate" }).click();
  await expect(page.getByText("No lines yet.")).toBeVisible();
  await expect(deposit(page)).toHaveValue("");
  const earlier = page.getByRole("region", { name: "Estimates for Hazel" }).getByRole("link");
  await expect(earlier).toHaveText([/\$89\.70.*Sent/, /\$425\.00.*Declined/]);
});

test("a nurse drafts an estimate, and a vet sends it", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto(DRAFT);
  await expect(page.getByText("A vet checks the draft and sends it to the owner.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save draft" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send estimate" })).toHaveCount(0);
});

test("removing a line changes the total and keeps the focus in the form", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto(DRAFT);
  await expect(total(page)).toHaveText("Total$141.00");
  await page.getByRole("button", { name: "Remove line 2" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(line(page, 2)).toHaveCount(0);
  await expect(total(page)).toHaveText("Total$65.00");
  await expect(page.getByRole("button", { name: "Add a line" })).toBeFocused();
});

test("an estimate that was sent says what came of it", async ({ page }) => {
  await signInAs(page, "nurse");
  const outcomes = [
    [2, "They can accept it until Feb 13, 2027."],
    [3, "Amy Fontaine accepted it on Jan 12, 2027."],
    [4, "Nobody answered, so it expired after Jan 7, 2027."],
    [15, "Hannah Cole declined it on Jan 9, 2027. Reason: cost."],
  ] as const;
  for (const [number, text] of outcomes) {
    await page.goto(estimate(number));
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.getByRole("button", { name: "Send estimate" })).toHaveCount(0);
  }
  await page.getByRole("link", { name: "Open the follow-up" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Follow-ups" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ziggy" })).toBeFocused();
});

test("the front desk and an admin read estimates but cannot write them", async ({ page }) => {
  for (const role of ["front_desk", "clinic_admin"] as const) {
    await signInAs(page, role);
    await page.goto(DRAFT);
    await expect(page.getByText("Tom Becker cannot see it yet.")).toBeVisible();
    await expect(page.getByText("2 × $38.00")).toBeVisible();
    await expect(main(page).getByRole("textbox")).toHaveCount(0);
    await page.goto(NEW_FOR_HAZEL);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/New estimate/);
    await expect(main(page).getByRole("button")).toHaveCount(0);
  }
});

test("an estimate needs a pet that is alive", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/estimates/new");
  await expect(page.getByRole("link", { name: "Go to Patients" })).toBeVisible();
  await page.goto(`/clinic/estimates/new?patient=${patient(17)}`);
  await expect(page.getByRole("heading", { level: 1, name: "Bruno has died" })).toBeVisible();
  await page.goto(estimate(999));
  await expect(page.getByRole("link", { name: "Back to Today" })).toBeVisible();
});

for (const width of [1280, 768, 375]) {
  test(`the estimate screens fit at ${width}px and are accessible`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await signInAs(page, "nurse");
    await page.goto(estimate(16));
    await expect(page.getByRole("heading", { level: 1, name: "Estimate for Shadow" })).toBeVisible();
    await expectFitsAndIsAccessible(page, width);
    await page.goto(DRAFT);
    await page.getByRole("button", { name: "Add a line" }).click();
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(line(page, 3).getByLabel("Description")).toBeFocused();
    await expectFitsAndIsAccessible(page, width);
  });
}
