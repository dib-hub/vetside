import { expect, type Page, test } from "@playwright/test";
import { DEMO_ROLES, expectFitsAndIsAccessible, signInAs } from "./helpers";

const main = (page: Page) => page.getByRole("main");
const panel = (page: Page) => page.getByRole("dialog");
const column = (page: Page, name: string) => main(page).getByRole("region", { name: new RegExp(`^${name}`) });
const card = (page: Page, pet: string) => main(page).getByRole("article").filter({ has: page.getByRole("button", { name: pet, exact: true }) });

async function open(page: Page, pet: string, action?: string) {
  await card(page, pet).getByRole("button").click();
  await expect(panel(page)).toContainText("declined on");
  if (action) await panel(page).getByRole("button", { name: action }).click();
}

test("the board shows what is due, and the filters live in the address", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/follow-ups");
  await expect(main(page)).toContainText("Care won back this month$4,860.00From 5 follow-ups");
  await expect(card(page, "Shadow")).toContainText("2 days late");
  await expect(card(page, "Pascal")).toContainText("Next step: Jan 14Due today");
  await expect(card(page, "Hazel")).toContainText("Visit: Fri, Jan 15, 8:30 AM");
  await expect(card(page, "Clover")).toContainText("Declined today");

  await page.getByLabel("Next step").selectOption("Due today or late");
  await expect(page.getByText("3 follow-ups shown")).toBeVisible();
  await expect(main(page).getByRole("article")).toHaveCount(3);
  await page.getByLabel("Assigned to").selectOption("No one yet");
  await expect(main(page).getByRole("article")).toHaveText([/Pascal/]);
  await page.reload();
  await expect(main(page).getByRole("article")).toHaveText([/Pascal/]);
  await page.getByLabel("Assigned to").selectOption("Dr. Marcus Reyes");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByLabel("Assigned to")).toBeFocused();
  await expect(page.getByText("14 follow-ups shown")).toBeVisible();
});

test("a call moves a new follow-up on, with the next day", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto("/clinic/follow-ups");
  await open(page, "Pascal", "Log a call");
  await panel(page).getByLabel("Next step on").fill("2027-01-13");
  await panel(page).getByRole("button", { name: "Save call" }).click();
  await expect(panel(page).getByLabel("What was said")).toBeFocused();
  await expect(panel(page).getByLabel("What was said")).toHaveAccessibleDescription("Write down what was said.");
  await expect(panel(page).getByLabel("Next step on")).toHaveAccessibleDescription("Choose today or a later day.");
  await panel(page).getByLabel("What was said").fill("José wants to think about it until Monday.");
  await panel(page).getByLabel("Next step on").fill("2027-01-18");
  await panel(page).getByRole("button", { name: "Save call" }).click();

  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByText("The call about Pascal is saved. It is now in Contacted.")).toBeVisible();
  await expect(column(page, "Contacted").getByRole("button", { name: "Pascal" })).toBeFocused();
  await expect(card(page, "Pascal")).toContainText("Next step: Jan 18");
  await open(page, "Pascal");
  await expect(panel(page).getByRole("listitem")).toHaveText([
    /José wants to think about it until Monday\.Sam Okafor, Jan 14, 10:35 AM/,
  ]);
  await panel(page).getByRole("link", { name: "Open the estimate" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Estimate for Pascal" })).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
});

test("a template shows what the owner gets, with the payment plan link", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/follow-ups");
  await open(page, "Clover", "Send a template");
  const preview = panel(page).getByRole("region", { name: "What Priya Raman gets" });
  await expect(preview).toContainText("We sent you an estimate for Clover.");
  await expect(preview).toContainText("/app/estimates/c0000000-0000-4000-8000-000000000014");
  await expect(preview).not.toContainText("{{");
  await panel(page).getByLabel("Template").selectOption("Other ways to pay");
  await expect(preview).toContainText("If the cost of Clover’s care is the problem");
  await expect(preview).not.toContainText("payplan.example");
  await panel(page).getByLabel("Add the payment plan links").check();
  await expect(preview).toContainText("https://payplan.example/harbor-lane");
  await panel(page).getByRole("button", { name: "Send message" }).click();
  await expect(column(page, "Contacted").getByRole("button", { name: "Clover" })).toBeFocused();
  await open(page, "Clover");
  await expect(panel(page)).toContainText("Message sent: Other ways to pay");
});

test("a booked visit of the same pet is linked, and a cancelled one is flagged", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic/follow-ups");
  await open(page, "Shadow", "Link a visit");
  await expect(panel(page)).toContainText("Shadow has no booked visit.");
  await panel(page).getByRole("button", { name: "Back" }).click();
  await panel(page).getByRole("button", { name: "Close", exact: true }).click();
  await expect(card(page, "Shadow").getByRole("button")).toBeFocused();

  await open(page, "Ziggy", "Link a visit");
  await panel(page).getByRole("button", { name: "Link visit" }).click();
  await expect(panel(page).getByLabel("Booked visit of Ziggy")).toBeFocused();
  await expect(panel(page).getByLabel("Booked visit of Ziggy").getByRole("option")).toHaveCount(3);
  await panel(page).getByLabel("Booked visit of Ziggy").selectOption({ index: 1 });
  await panel(page).getByRole("button", { name: "Link visit" }).click();
  await expect(column(page, "Booked").getByRole("button", { name: "Ziggy" })).toBeFocused();
  await expect(card(page, "Ziggy")).toContainText("Visit: Fri, Jan 15");

  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/calendar?date=2027-01-19");
  await main(page).getByRole("button", { name: /^Rocket/ }).click();
  await panel(page).getByRole("button", { name: "Cancel visit Rocket" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel visit" }).click();
  await page.getByRole("link", { name: "Follow-ups" }).click();
  await expect(card(page, "Rocket")).toContainText("The visit will not happen");
  await open(page, "Rocket", "Log a call");
  await panel(page).getByLabel("What was said").fill("Dev will call when he is back.");
  await panel(page).getByRole("button", { name: "Save call" }).click();
  await expect(column(page, "Contacted").getByRole("button", { name: "Rocket" })).toBeFocused();
  await expect(card(page, "Rocket")).toContainText("Next step: Jan 17");
});

test("someone else takes over a late follow-up and closes it as lost with a reason", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/follow-ups");
  await open(page, "Shadow", "Change person or day");
  await panel(page).getByLabel("Assigned to").selectOption("Riley Chen");
  await panel(page).getByRole("button", { name: "Save" }).click();
  await expect(card(page, "Shadow")).toContainText("Assigned to Riley Chen");
  await expect(card(page, "Shadow")).toContainText("2 days late");

  await open(page, "Shadow", "Close as lost");
  await panel(page).getByRole("button", { name: "Close as lost" }).click();
  await expect(panel(page).getByLabel("Why it is lost")).toHaveAccessibleDescription(/Enter the reason/);
  await panel(page).getByLabel("Why it is lost").fill("The other vet does the surgery.");
  await panel(page).getByRole("button", { name: "Close as lost" }).click();
  await expect(column(page, "Closed this month").getByRole("button", { name: "Shadow" })).toBeFocused();
  await expect(main(page)).toContainText("$4,860.00");
  await open(page, "Shadow");
  await expect(panel(page)).toContainText("Closed on Jan 14, 2027. The other vet does the surgery.");
  await expect(panel(page).getByRole("button", { name: "Log a call" })).toHaveCount(0);
});

test("every role works on the board, and nobody can close one as won", async ({ page }) => {
  for (const role of DEMO_ROLES) {
    await signInAs(page, role);
    await page.goto("/clinic/follow-ups");
    await open(page, "Peanut");
    await expect(panel(page)).toContainText("This closes as won by itself when the linked visit is paid.");
    await expect(panel(page).getByRole("region", { name: "What happens next" }).getByRole("button")).toHaveText([
      "Log a call",
      "Send a template",
      "Link a visit",
      "Change person or day",
      "Close as lost",
    ]);
  }
});

for (const width of [1280, 768, 375]) {
  test(`the follow-up board fits at ${width}px and is accessible`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await signInAs(page, "nurse");
    await page.goto("/clinic/follow-ups");
    await expect(page.getByText("14 follow-ups shown")).toBeVisible();
    await expectFitsAndIsAccessible(page, width);
    await open(page, "Ziggy");
    await expectFitsAndIsAccessible(page, width);
    await panel(page).getByRole("button", { name: "Send a template" }).click();
    await expect(panel(page).getByLabel("Template")).toBeVisible();
    await expectFitsAndIsAccessible(page, width);
  });
}
