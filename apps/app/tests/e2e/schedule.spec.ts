import { expect, type Page, test } from "@playwright/test";
import { expectFitsAndIsAccessible, signInAs } from "./helpers";

const PATEL = "20000000-0000-4000-8000-000000000002";
const REYES = "20000000-0000-4000-8000-000000000003";
const main = (page: Page) => page.getByRole("main");
const panel = (page: Page) => page.getByRole("dialog");
const column = (page: Page, name: string) => main(page).getByRole("region", { name });
const visit = (page: Page, pet: string) => main(page).getByRole("button", { name: new RegExp(`^${pet}`) });

test("front desk books a visit, and Today shows it", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto("/clinic/calendar");
  await page.getByRole("button", { name: "Book a visit" }).click();
  await expect(panel(page).getByLabel("Patient")).toBeFocused();
  await expect(panel(page).getByLabel("Time")).toBeDisabled();

  await panel(page).getByRole("button", { name: "Book visit" }).click();
  await expect(panel(page).getByLabel("Patient")).toBeFocused();
  await expect(panel(page).getByLabel("Patient")).toHaveAccessibleDescription(/Find the patient/);
  await expect(panel(page).getByLabel("Reason for the visit")).toHaveAccessibleDescription("Enter the reason for the visit.");

  // Bruno has died, so only Maria's other dog can be booked.
  await panel(page).getByLabel("Patient").fill("maria");
  await expect(panel(page).getByRole("listitem")).toHaveCount(2);
  await expect(panel(page).getByRole("listitem").filter({ hasText: "Bruno" })).toContainText("Deceased");
  await expect(panel(page).getByRole("button", { name: /^Bruno/ })).toHaveCount(0);
  await panel(page).getByLabel("Patient").fill("shadow");
  await expect(panel(page).getByRole("button", { name: /^Shadow/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(panel(page).getByLabel("Service")).toBeFocused();
  await panel(page).getByRole("button", { name: "Change" }).click();
  await expect(panel(page).getByLabel("Patient")).toBeFocused();
  await panel(page).getByLabel("Patient").fill("shadow");
  await panel(page).getByRole("button", { name: /^Shadow/ }).click();
  await panel(page).getByLabel("Service").selectOption("Sick visit, In clinic, 30 min");
  await panel(page).getByLabel("Vet").selectOption("Dr. Anika Patel");

  // Moose is at 11:00 and Mochi at 11:40, Willow at 1:30 and Saffron at 2:15.
  const times = panel(page).getByLabel("Time").getByRole("option");
  await expect(times).toHaveText(["Choose one", "3:00 PM", "3:15 PM", "3:30 PM", "3:45 PM", "4:00 PM", "4:15 PM", "4:30 PM"]);
  await panel(page).getByLabel("Time").selectOption("3:15 PM");
  await expect(panel(page).getByText("At Mission.")).toBeVisible();
  await panel(page).getByLabel("Reason for the visit").fill("Swollen ear");
  await panel(page).getByRole("button", { name: "Book visit" }).click();

  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Book a visit" })).toBeFocused();
  await expect(page.getByText("Shadow is booked with Dr. Anika Patel for Thu, Jan 14, 3:15 PM PST.")).toBeVisible();
  await expect(column(page, "Dr. Anika Patel").getByRole("button", { name: /^Shadow/ })).toBeVisible();

  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.getByRole("region", { name: /^Upcoming/ }).getByRole("link", { name: "Shadow" })).toBeVisible();
});

test("a day without free time leads to the next one that has it", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto("/clinic/calendar?date=2027-01-22");
  await expect(column(page, "Dr. Anika Patel").getByRole("button", { name: /^Blocked/ })).toBeVisible();
  await page.getByRole("button", { name: "Book a visit" }).click();
  await panel(page).getByLabel("Service").selectOption("Video visit, Video, 20 min");
  await panel(page).getByLabel("Vet").selectOption("Dr. Anika Patel");
  await expect(panel(page).getByLabel("Time")).toHaveAccessibleDescription("This vet has no free time on this day.");
  await panel(page).getByRole("button", { name: "Go to Mon, Jan 25" }).click();
  await expect(panel(page).getByLabel("Date")).toHaveValue("2027-01-25");
  await expect(panel(page).getByLabel("Time")).toBeFocused();
  await expect(panel(page).getByLabel("Time").getByRole("option").nth(1)).toHaveText("8:00 AM PST");
});

test("a visit moves with the keyboard alone", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto("/clinic/calendar");
  await visit(page, "Willow").focus();
  await page.keyboard.press("Enter");
  // The owner lives in Arizona.
  await expect(panel(page)).toContainText("1:30 PM to 1:50 PM PST");
  await expect(panel(page)).toContainText("2:30 PM to 2:50 PM MST");
  await panel(page).getByRole("button", { name: "Move visit" }).focus();
  await page.keyboard.press("Enter");
  await expect(panel(page).getByRole("heading", { name: "Move Willow’s visit" })).toBeVisible();
  await expect(panel(page).getByLabel("Time")).toHaveValue("13:30");
  await panel(page).getByRole("button", { name: "Move visit" }).press("Enter");
  await expect(panel(page).getByLabel("Time")).toHaveAccessibleDescription(/The visit is already at this time/);
  await expect(panel(page).getByLabel("Time")).toBeFocused();

  await panel(page).getByLabel("Date").fill("2027-01-18");
  await expect(panel(page).getByLabel("Time")).toHaveAccessibleDescription("1:30 PM is not free on this day. Choose another time.");
  await panel(page).getByRole("button", { name: "Move visit" }).click();
  await expect(panel(page)).toBeVisible();
  await panel(page).getByLabel("Time").selectOption("2:15 PM PST");
  await expect(panel(page).getByText("3:15 PM MST for the owner.")).toBeVisible();
  await panel(page).getByRole("button", { name: "Move visit" }).press("Enter");

  await expect(page.getByText("Willow is moved to Mon, Jan 18, 2:15 PM PST with Dr. Anika Patel.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Monday, January 18, 2027" })).toBeFocused();
  await expect(visit(page, "Willow")).toBeVisible();
});

test("dragging a visit asks before it moves", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1400 });
  await signInAs(page, "front_desk");
  await page.goto("/clinic/calendar");
  const saffron = visit(page, "Saffron");
  // From 2:15 PM with Dr. Patel to 4:00 PM with Dr. Reyes: 105 minutes of 1.6 pixels lower.
  const target = column(page, "Dr. Marcus Reyes").getByRole("list");
  const [from, to] = [await saffron.boundingBox(), await target.boundingBox()];
  if (!from || !to) throw new Error("The calendar is not on screen");
  await saffron.dragTo(target, { sourcePosition: { x: 20, y: 10 }, targetPosition: { x: 100, y: from.y - to.y + 10 + 105 * 1.6 } });

  await expect(panel(page).getByLabel("Vet")).toHaveValue(REYES);
  await expect(panel(page).getByLabel("Time")).toHaveValue("16:00");
  await page.keyboard.press("Escape");
  await expect(column(page, "Dr. Anika Patel").getByRole("button", { name: /^Saffron/ })).toBeVisible();

  await saffron.dragTo(target, { sourcePosition: { x: 20, y: 10 }, targetPosition: { x: 100, y: from.y - to.y + 10 + 105 * 1.6 } });
  await panel(page).getByRole("button", { name: "Move visit" }).click();
  await expect(column(page, "Dr. Marcus Reyes").getByRole("button", { name: /^Saffron 4:00 PM/ })).toBeVisible();
});

test("cancelling says what the owner gets back and frees the time", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/calendar");
  await visit(page, "Willow").click();
  await panel(page).getByRole("button", { name: "Cancel visit Willow" }).click();
  const question = page.getByRole("alertdialog");
  // Less than 24 hours before the visit, so the clinic keeps the deposit.
  await expect(question).toContainText("If Noah Fischer has paid, your cancellation rule gives back $45.00 of $65.00.");
  await expect(question.getByRole("button", { name: "Keep the visit" })).toBeFocused();
  await question.getByRole("button", { name: "Cancel visit" }).click();
  await expect(page.getByText("Willow’s visit is canceled, and the time is free again.")).toBeVisible();
  await expect(visit(page, "Willow")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Thursday, January 14, 2027" })).toBeFocused();

  await page.goto("/clinic/calendar?date=2027-01-19");
  await visit(page, "Rocket").click();
  await panel(page).getByRole("button", { name: "Cancel visit Rocket" }).click();
  await expect(question).toContainText("If Dev Kapoor has paid, your cancellation rule gives back the full $110.00.");
});

test("a vet blocks and opens only their own time", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic/calendar");
  await expect(page.getByRole("button", { name: "Book a visit" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Weekly hours" })).toHaveCount(0);

  await visit(page, "Blocked").click();
  await expect(panel(page)).toContainText("Staff meeting");
  await expect(panel(page).getByRole("button", { name: "Open this time again" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Block time" }).click();
  await expect(panel(page).getByLabel("Vet")).toHaveCount(0);
  await panel(page).getByLabel("All day").uncheck();
  await panel(page).getByLabel("Until").fill("11:00");
  await panel(page).getByRole("button", { name: "Block time" }).click();
  await expect(panel(page).getByLabel("Until")).toHaveAccessibleDescription("Enter a start time and a later end time.");
  await panel(page).getByLabel("Until").fill("14:00");
  // An emptied time must not take the screen down, also over several days.
  await panel(page).getByLabel("Last day").fill("2027-01-15");
  await panel(page).getByLabel("From").fill("");
  await panel(page).getByRole("button", { name: "Block time" }).click();
  await expect(panel(page).getByLabel("Until")).toHaveAccessibleDescription("Enter a start time and a later end time.");
  await panel(page).getByLabel("From").fill("12:00");
  await panel(page).getByLabel("Last day").fill("2027-01-14");
  await expect(panel(page).getByText("1 visit is already booked in this time. It stays booked until it is moved or canceled.")).toBeVisible();
  await panel(page).getByLabel("Reason").fill("Dentist");
  await panel(page).getByRole("button", { name: "Block time" }).click();

  // The visit in the blocked time stays, and neither covers the other.
  const own = column(page, "Dr. Anika Patel");
  await expect(own.getByRole("button", { name: /^Blocked 12:00 PM to 2:00 PM/ })).toBeVisible();
  const [left, right] = (
    await Promise.all([/^Willow/, /^Blocked/].map((name) => own.getByRole("button", { name }).boundingBox()))
  )
    .map((box) => box ?? { x: 0, width: 0 })
    .sort((a, b) => a.x - b.x);
  expect(left.x + left.width).toBeLessThanOrEqual(right.x);
  await own.getByRole("button", { name: /^Blocked/ }).press("Enter");
  await panel(page).getByRole("button", { name: "Open this time again" }).click();
  await page.getByRole("button", { name: "Open again" }).click();
  await expect(own.getByRole("button", { name: /^Blocked/ })).toHaveCount(0);
});

test("a nurse sees the calendar but cannot change it", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/calendar");
  await visit(page, "Willow").click();
  await expect(panel(page)).toContainText("Loose stools since Monday");
  await expect(panel(page).getByRole("button")).toHaveText([""]);
  await page.keyboard.press("Escape");
  await expect(visit(page, "Willow")).toBeFocused();
  for (const name of ["Book a visit", "Block time"]) await expect(page.getByRole("button", { name })).toHaveCount(0);
  await expect(visit(page, "Willow")).toHaveAttribute("draggable", "false");
});

for (const role of ["vet", "nurse"] as const) {
  test(`${role} cannot open the weekly hours`, async ({ page }) => {
    await signInAs(page, role);
    await page.goto("/clinic/calendar/availability");
    await expect(page.getByRole("heading", { name: "Your role can’t open Weekly hours" })).toBeVisible();
    await expect(main(page).getByRole("combobox")).toHaveCount(0);
  });
}

test("new weekly hours show in the calendar", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto("/clinic/calendar");
  await page.getByRole("link", { name: "Weekly hours" }).click();
  await expect(page.getByRole("heading", { name: "Online booking" })).toHaveCount(0);

  await page.getByRole("button", { name: "Add hours on Sunday" }).click();
  const sunday = page.getByRole("group", { name: "Sunday, hours 1" });
  await expect(sunday.getByLabel("From")).toBeFocused();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(sunday.getByLabel("Until")).toHaveAccessibleDescription("Enter a start time and a later end time.");
  await sunday.getByLabel("From").fill("10:00");
  await sunday.getByLabel("Until").fill("12:00");
  await page.getByRole("button", { name: "Remove hours 1 on Friday" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByRole("button", { name: "Add hours on Friday" })).toBeFocused();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Done\./)).toBeVisible();

  await main(page).getByRole("link", { name: "Calendar" }).click();
  await page.getByRole("button", { name: "Book a visit" }).click();
  await panel(page).getByLabel("Service").selectOption("Video visit, Video, 20 min");
  await panel(page).getByLabel("Vet").selectOption("Dr. Anika Patel");
  await panel(page).getByLabel("Date").fill("2027-01-17");
  await expect(panel(page).getByLabel("Time").getByRole("option", { name: "10:00 AM PST" })).toBeAttached();
  await panel(page).getByLabel("Date").fill("2027-01-15");
  await expect(panel(page).getByText("This vet has no free time on this day.")).toBeVisible();
  await page.keyboard.press("Escape");
});

test("changing the vet asks before it drops unsaved hours", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto("/clinic/calendar/availability");
  const vet = page.getByLabel("Vet", { exact: true });
  const start = page.getByRole("group", { name: "Monday, hours 1" }).getByLabel("From");
  // Text typed before the page's script has loaded is lost, so first wait until the screen answers.
  await expect(async () => {
    await vet.selectOption("Dr. Marcus Reyes");
    await expect(page).toHaveURL(/vet=/, { timeout: 500 });
  }).toPass();
  await vet.selectOption("Dr. Anika Patel");
  await expect(vet).toHaveValue(PATEL);

  await start.fill("07:00");
  await vet.selectOption("Dr. Marcus Reyes");
  await expect(page.getByRole("alertdialog")).toContainText("Your changes to the hours of Dr. Anika Patel are not saved yet.");
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(vet).toHaveValue(PATEL);
  await expect(vet).toBeFocused();
  await expect(start).toHaveValue("07:00");

  await vet.selectOption("Dr. Marcus Reyes");
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(vet).toHaveValue(REYES);
  await vet.selectOption("Dr. Anika Patel");
  await expect(vet).toHaveValue(PATEL);
  await expect(start).toHaveValue("08:00");
});

test("a clinic admin sets the limits for online booking", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/calendar/availability");
  const limits = page.getByRole("region", { name: "Online booking" });
  await limits.getByLabel("Farthest ahead").fill("0");
  await limits.getByRole("button", { name: "Save changes" }).click();
  await expect(limits.getByLabel("Farthest ahead")).toHaveAccessibleDescription("Days from today. Enter 1 to 365 days.");
  await limits.getByLabel("Farthest ahead").fill("30");
  await limits.getByRole("button", { name: "Save changes" }).click();
  await expect(limits.getByText(/^Done\./)).toBeVisible();
});

test("the week shows one vet, and its address can be shared", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic/calendar");
  await page.getByRole("button", { name: "Week", exact: true }).click();
  await expect(page.getByRole("heading", { name: "January 11 to January 17, 2027" })).toBeVisible();
  await expect(page.getByLabel("Vet", { exact: true })).toHaveValue(PATEL);
  await page.getByLabel("Vet", { exact: true }).selectOption("Dr. Marcus Reyes");
  await page.getByRole("button", { name: "Next week" }).click();
  await expect(column(page, "Mon, Jan 18").getByRole("button", { name: /^Nala 2:00 PM.*Awaiting payment/ })).toBeVisible();
  await expect(page).toHaveURL(`/clinic/calendar?view=week&vet=${REYES}&date=2027-01-21`);

  await page.reload();
  await expect(page.getByRole("heading", { name: "January 18 to January 24, 2027" })).toBeVisible();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page.getByRole("heading", { name: "January 11 to January 17, 2027" })).toBeVisible();

  // Until the year is complete, the date is one nobody can plan for.
  await page.getByLabel("Go to date").pressSequentially("02222027");
  await expect(page.getByRole("heading", { name: "February 22 to February 28, 2027" })).toBeVisible();
  await page.goto("/clinic/calendar?date=9999-12-31&vet=nobody");
  await expect(page.getByRole("heading", { name: "Thursday, January 14, 2027" })).toBeVisible();
});

test("the calendar loads older visits when someone goes back to them", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic/calendar");
  await expect(visit(page, "Willow")).toBeVisible();
  // Typing before the page's script has loaded does nothing, so first wait until the screen answers.
  await expect(async () => {
    await page.getByRole("button", { name: "Previous day" }).click();
    await expect(page).toHaveURL(/date=/, { timeout: 500 });
  }).toPass();
  const loaded = page.waitForResponse((response) => response.url().includes("date=2026-11-04") && response.ok());
  await page.getByLabel("Go to date").fill("2026-11-04");
  await loaded;
  await expect(page.getByRole("heading", { name: "Wednesday, November 4, 2026" })).toBeVisible();
  await expect(page.getByText("No visits. Times are in PST.")).toBeVisible();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(visit(page, "Willow")).toBeVisible();
});

test("only a vet marks a no-show, once the owner is 10 minutes late", async ({ page, context }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic");
  await expect(page.getByRole("button", { name: /^Mark no-show/ })).toHaveCount(1);
  await page.getByRole("button", { name: "Mark no-show Nala" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("gives back $45.00 of $65.00.");
  await page.getByRole("alertdialog").getByRole("button", { name: "Mark no-show" }).click();
  const done = page.getByRole("region", { name: /^Done/ });
  await expect(done.getByRole("article").filter({ hasText: "Nala" })).toContainText("No-show");
  await expect(done.getByRole("link", { name: "Nala" })).toBeFocused();

  const other = await context.newPage();
  await signInAs(other, "front_desk");
  await other.goto("/clinic");
  await expect(other.getByRole("link", { name: "Nala" })).toBeVisible();
  await expect(other.getByRole("button", { name: /^Mark no-show/ })).toHaveCount(0);
});

const PAGES = ["/clinic/calendar", "/clinic/calendar?view=week", "/clinic/calendar/availability"];
for (const width of [1280, 768, 375]) {
  test(`the schedule fits and is accessible at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await signInAs(page, "clinic_admin");
    for (const url of PAGES) {
      await page.goto(url);
      await expect(page.getByLabel("Vet", { exact: true })).toBeVisible();
      await expectFitsAndIsAccessible(page, width);
    }
    await page.goto("/clinic/calendar");
    await page.getByRole("button", { name: "Book a visit" }).click();
    await panel(page).getByLabel("Patient").fill("pe");
    await expect(panel(page).getByRole("listitem")).toHaveCount(4);
    await expectFitsAndIsAccessible(page, width);
    await page.keyboard.press("Escape");
    await main(page).getByRole("button", { name: /Willow/ }).click();
    await expect(panel(page)).toContainText("Loose stools since Monday");
    await expectFitsAndIsAccessible(page, width);
  });
}
