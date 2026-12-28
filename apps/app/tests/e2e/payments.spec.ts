import { expect, type Page, test } from "@playwright/test";
import { expectFitsAndIsAccessible, signInAs } from "./helpers";

const visitId = (number: number) => `30000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const OLIVE = visitId(3);
const HAZEL = visitId(4);
const JUNIPER = visitId(6);
const ROCKET = visitId(7);
const PEARL = visitId(8);
const PEPPER = visitId(10);
const WILLOW = visitId(13);
const SAFFRON = visitId(15);
const GUS = visitId(117);
const payment = (page: Page) => page.getByRole("region", { name: "Payment", exact: true });
/** One line of the totals, for example "Paid $25.00". */
const total = (page: Page, name: string) =>
  payment(page).locator("dl > div").filter({ has: page.getByText(name, { exact: true }) }).getByRole("definition");
const heading = (page: Page) => page.getByRole("heading", { name: "Payment", exact: true });

/** Clicks until the page answers, because a click before React is ready does nothing. */
async function openWith(page: Page, button: string, dialog: "dialog" | "alertdialog") {
  await expect(async () => {
    await payment(page).getByRole("button", { name: button }).click({ timeout: 2000 });
    await expect(page.getByRole(dialog)).toBeVisible({ timeout: 500 });
  }).toPass();
  return page.getByRole(dialog);
}

test("front desk asks for the rest once, and it only counts when Stripe confirms", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto(`/clinic/visits/${ROCKET}`);
  await expect(total(page, "Paid")).toHaveText("$25.00");
  await expect(total(page, "Left to pay")).toHaveText("$85.00");

  let question = await openWith(page, "Send pay link for $85.00", "alertdialog");
  await question.getByRole("button", { name: "Not now" }).click();
  await expect(payment(page).getByRole("button", { name: "Send pay link for $85.00" })).toBeFocused();
  question = await openWith(page, "Send pay link for $85.00", "alertdialog");
  await expect(question).toContainText("Send Dev Kapoor a pay link for $85.00?");
  await question.getByRole("button", { name: "Send pay link" }).click();

  await expect(heading(page)).toBeFocused();
  await expect(payment(page).getByRole("status")).toHaveText("The pay link for $85.00 is waiting for confirmation.");
  const row = payment(page).getByRole("listitem").last();
  await expect(row).toContainText("Pay link$85.00");
  await expect(row).toContainText("By Sam Okafor");
  await expect(row).toContainText("Waiting for confirmation");
  await expect(total(page, "Paid")).toHaveText("$25.00");
  await expect(total(page, "Left to pay")).toHaveText("$85.00");
  await expect(payment(page).getByRole("button", { name: /Send pay link/ })).toHaveCount(0);
});

test("a refund needs a reason, never goes past what is left, and waits", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto(`/clinic/visits/${PEPPER}`);
  const panel = await openWith(page, "Refund", "dialog");
  // Today is less than 24 hours before the visit, so the rule keeps the deposit of $25.00.
  await expect(panel).toContainText("If you cancel this visit now, your cancellation rule gives back $85.00.");
  const amount = panel.getByLabel("Amount in USD");
  await expect(amount).toHaveValue("85.00");
  await amount.fill("110.01");
  await panel.getByRole("button", { name: "Continue" }).click();
  await expect(amount).toHaveAccessibleDescription("Enter an amount above 0 that is not more than what is left to refund.");
  await expect(amount).toHaveAttribute("aria-invalid", "true");
  await expect(panel.getByLabel("Reason")).toHaveAttribute("aria-invalid", "true");
  await expect(amount).toBeFocused();
  await amount.fill("30");
  await panel.getByLabel("Reason").fill("The visit was shorter than planned.");
  await panel.getByRole("button", { name: "Continue" }).click();
  const question = page.getByRole("alertdialog");
  await expect(question).toHaveAccessibleName("Refund $30.00 to Grace Liu?");
  await question.getByRole("button", { name: "Not now" }).click();
  await expect(panel.getByRole("button", { name: "Continue" })).toBeFocused();
  await panel.getByRole("button", { name: "Continue" }).click();
  await question.getByRole("button", { name: "Refund" }).click();

  await expect(panel).toHaveCount(0);
  await expect(payment(page).getByRole("button", { name: "Refund" })).toBeFocused();
  await expect(payment(page).getByRole("status")).toHaveText("The refund of $30.00 is waiting for confirmation.");
  const row = payment(page).getByRole("listitem").last();
  await expect(row).toContainText("The visit was shorter than planned.");
  await expect(row).toContainText("Waiting for confirmation");
  await expect(total(page, "Paid")).toHaveText("$110.00");
  await expect(total(page, "Refunded")).toHaveCount(0);

  // What waits cannot be given back a second time.
  await openWith(page, "Refund", "dialog");
  await expect(panel).toContainText("At most $80.00.");
  await panel.getByRole("radio", { name: "Everything that is left, $80.00" }).check();
  await panel.getByLabel("Reason").fill("The owner was unhappy.");
  await panel.getByRole("button", { name: "Continue" }).click();
  await question.getByRole("button", { name: "Refund" }).click();
  await expect(payment(page).getByRole("status")).toHaveText("The refund of $80.00 is waiting for confirmation.");
  await expect(payment(page).getByRole("button", { name: "Refund" })).toHaveCount(0);
  await expect(heading(page)).toBeFocused();
});

test("a failed payment offers a pay link, and a link that waits does not", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto(`/clinic/visits/${OLIVE}`);
  await expect(payment(page).getByRole("listitem").last()).toContainText("Failed");
  await expect(payment(page).getByRole("button", { name: "Send pay link for $45.00" })).toBeVisible();
  await page.goto(`/clinic/visits/${HAZEL}`);
  await expect(payment(page).getByRole("listitem").last()).toContainText("Waiting for confirmation");
  await expect(payment(page).getByRole("button", { name: /Send pay link/ })).toHaveCount(0);
});

test("cancelling a visit starts the refund of the clinic's own rule", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto(`/clinic/visits/${WILLOW}`);
  await openWith(page, "Refund", "dialog");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Calendar" }).first().click();
  await page.getByRole("button", { name: /Willow/ }).first().click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "Cancel visit Willow" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel visit" }).click();
  await expect(page.getByText("Willow’s visit is canceled, and the time is free again.")).toBeVisible();

  await page.goBack();
  const row = payment(page).getByRole("listitem").last();
  await expect(row).toContainText("Refund$45.00");
  await expect(row).toContainText("By your cancellation rule");
  await expect(row).toContainText("Waiting for confirmation");
  await expect(total(page, "Left to pay")).toHaveText("$0.00");
  // The clinic can still give back the deposit it kept.
  const refund = await openWith(page, "Refund", "dialog");
  await expect(refund).toContainText("At most $20.00.");
});

test("a refund goes back to each card the owner paid with", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto(`/clinic/visits/${GUS}`);
  const panel = await openWith(page, "Refund", "dialog");
  await panel.getByRole("radio", { name: "Everything that is left, $95.00" }).check();
  await panel.getByLabel("Reason").fill("The owner moved away.");
  await panel.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Refund" }).click();
  await expect(payment(page).getByRole("status")).toHaveText("The refund of $95.00 is waiting for confirmation.");
  const refunds = payment(page).getByRole("listitem").filter({ hasText: "The owner moved away." });
  await expect(refunds).toHaveCount(2);
  await expect(refunds.nth(0)).toContainText("Refund$70.00Visa ending in 8260");
  await expect(refunds.nth(1)).toContainText("Refund$25.00Mastercard ending in 5556");
  await expect(payment(page).getByRole("button", { name: "Refund" })).toHaveCount(0);
});

test("cancelling a visit closes its open pay link, also after check-in", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto("/clinic");
  await page.getByRole("button", { name: "Check in Saffron" }).click();
  await page.getByRole("link", { name: "Saffron" }).click();
  const question = await openWith(page, "Send pay link for $70.00", "alertdialog");
  await question.getByRole("button", { name: "Send pay link" }).click();
  await expect(payment(page)).toContainText("Waiting for confirmation");
  await expect(page).toHaveURL(new RegExp(SAFFRON));

  await page.getByRole("link", { name: "Calendar" }).first().click();
  await page.getByRole("main").getByRole("button", { name: /^Saffron/ }).click();
  const panel = page.getByRole("dialog");
  await expect(panel.getByRole("button", { name: "Move visit" })).toHaveCount(0);
  await panel.getByRole("button", { name: "Cancel visit Saffron" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel visit" }).click();
  await expect(page.getByText("Saffron’s visit is canceled, and the time is free again.")).toBeVisible();

  await page.goBack();
  await expect(payment(page).getByRole("listitem").filter({ hasText: "Pay link" })).toContainText("Closed with the visit");
  await expect(payment(page)).not.toContainText("Waiting for confirmation");
  await expect(payment(page).getByRole("button", { name: /Send pay link/ })).toHaveCount(0);
});

test("only roles that manage payments get anything about money", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(`/clinic/visits/${ROCKET}`);
  await expect(payment(page).getByRole("button", { name: "Send pay link for $85.00" })).toBeVisible();
  for (const role of ["vet", "nurse"] as const) {
    await signInAs(page, role);
    const response = await page.goto(`/clinic/visits/${ROCKET}`);
    await expect(page.getByRole("heading", { name: "Rocket’s visit" })).toBeVisible();
    await expect(payment(page)).toHaveCount(0);
    // The last four of the card the owner paid with.
    expect(await response?.text()).not.toContain("1117");
  }
});

test("a vet lets the owner in, writes during the call and completes the visit after it", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto(`/clinic/visits/${PEARL}`);
  // The owner waits, so the visit starts by letting them in.
  await expect(page.getByRole("button", { name: "Start visit" })).toHaveCount(0);
  await page.getByRole("link", { name: "Open video room" }).click();
  await expect(page.getByRole("heading", { name: "Video visit with Pearl" })).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByText("This demo has no video.")).toBeVisible();
  const status = page.getByRole("region", { name: "Video call" }).getByRole("status");
  await expect(status).toHaveText("Amy Fontaine is waiting to come in.");
  await expect(page.getByText(/^Allergies|^No known allergies/).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "What the rules allow" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Amy Fontaine: \+1 415/ })).toHaveAttribute("href", /^tel:\+1/);

  await page.getByRole("button", { name: "Let Amy Fontaine in" }).click();
  await expect(status).toContainText("The visit has started.");
  await expect(status).toBeFocused();
  await expect(page.getByRole("button", { name: "Let Amy Fontaine in" })).toHaveCount(0);
  // The visit stays in the page, hidden, while the room is open.
  const notes = page.getByLabel("Your notes").filter({ visible: true });
  await notes.fill("Coughs when she runs.");
  await page.getByRole("link", { name: "Leave the room" }).click();

  await expect(page.getByRole("heading", { name: "Pearl’s visit" })).toBeVisible();
  await expect(notes).toHaveValue("Coughs when she runs.");
  await expect(page.getByRole("button", { name: "Complete visit" })).toBeVisible();
});

test("the room says why there is no call", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto(`/clinic/visits/${WILLOW}/room`);
  await expect(page.getByText("The room opens for Noah Fischer 10 minutes before the visit.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Let / })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "What the rules allow" })).toContainText(
    "Examine by video and prescribe: up to 14 days of supply and 1 refill.",
  );
  await page.goto(`/clinic/visits/${OLIVE}/room`);
  await expect(page.getByRole("heading", { name: "The video room for Olive is closed" })).toBeVisible();
  await page.goto(`/clinic/visits/${ROCKET}/room`);
  await expect(page.getByRole("heading", { name: "Rocket’s visit is in the clinic" })).toBeVisible();
  await page.goto("/clinic/visits/not-a-visit/room");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  for (const role of ["clinic_admin", "nurse", "front_desk"] as const) {
    await signInAs(page, role);
    await page.goto(`/clinic/visits/${PEARL}/room`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Amy Fontaine")).toHaveCount(0);
  }
});

for (const width of [1280, 768, 375]) {
  test(`the payment panel and the room fit and are accessible at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await signInAs(page, "vet");
    for (const id of [PEARL, JUNIPER]) {
      await page.goto(`/clinic/visits/${id}/room`);
      await expect(page.getByLabel("Your notes")).toBeVisible();
      await expectFitsAndIsAccessible(page, width);
    }

    await signInAs(page, "clinic_admin");
    await page.goto(`/clinic/visits/${ROCKET}`);
    if (width < 1280) {
      await expect(async () => {
        await page.getByRole("tab", { name: "Payment" }).click();
        await expect(payment(page)).toBeVisible({ timeout: 500 });
      }).toPass();
    }
    await expect(payment(page)).toBeVisible();
    await expectFitsAndIsAccessible(page, width);

    await signInAs(page, "front_desk");
    await page.goto(`/clinic/visits/${PEPPER}`);
    await openWith(page, "Refund", "dialog");
    await expectFitsAndIsAccessible(page, width);
  });
}
