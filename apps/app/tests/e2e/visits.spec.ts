import { expect, type Page, test } from "@playwright/test";
import { expectFitsAndIsAccessible, signInAs, signInAsReyes } from "./helpers";

const visitId = (number: number) => `30000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const JUNIPER = visitId(6);
const ROCKET = visitId(7);
const MOOSE = visitId(9);
const WILLOW = visitId(13);
const WHISKERS = visitId(135);
const section = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** Opens a visit and waits until typing in it is kept. */
async function openVisit(page: Page, id: string) {
  await page.goto(`/clinic/visits/${id}`);
  const notes = page.getByLabel("Your notes");
  const before = await notes.inputValue();
  await expect(async () => {
    await notes.fill(`${before} `);
    await expect(section(page, "Visit notes")).toContainText("Started by", { timeout: 500 });
  }).toPass();
}

async function addMedicine(page: Page, { days, refills, group }: { days: string; refills: string; group: string }) {
  const plan = section(page, "Plan");
  await plan.getByRole("button", { name: "Add medicine" }).click();
  await plan.getByLabel("Medicine and strength").fill("Maropitant 16 mg");
  await plan.getByLabel("Dose").fill("One tablet by mouth");
  await plan.getByLabel("How often").fill("Once a day");
  await plan.getByLabel("Days of supply").fill(days);
  await plan.getByLabel("Refills").fill(refills);
  await plan.getByLabel("Drug class").selectOption(group);
}

test("a nurse changes and approves an intake, and Today counts one less", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic");
  await page.getByRole("link", { name: "2 intakes to approve for today" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Intake" })).toBeVisible();
  await expect(page.getByText("4 intakes shown")).toBeVisible();
  await page.getByRole("link", { name: /Moose.*Stiff after walks/ }).click();

  await expect(page.getByText("AI drafted this from the owner’s answers")).toBeVisible();
  await expect(page.getByText("moose-history.pdf, page 2")).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByLabel("Problem", { exact: true })).toBeFocused();
  await page.getByLabel("Problem", { exact: true }).fill("");
  await page.getByRole("button", { name: "Save summary" }).click();
  await expect(page.getByLabel("Problem", { exact: true })).toHaveAccessibleDescription("Describe the problem.");
  await page.getByLabel("Problem", { exact: true }).fill("Stiff after walks, worse this week.");
  await page.getByLabel("Questions to ask").fill("Which leg is worse?\n\nCan he climb stairs?");
  await page.getByRole("button", { name: "Save summary" }).click();

  await expect(page.getByRole("heading", { name: "Summary for the vet" })).toBeFocused();
  await expect(page.getByText("AI drafted this, and your team changed it.")).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "Can he climb stairs?" })).toBeVisible();

  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Moose’s intake is approved.")).toBeVisible();
  await expect(page.getByText("Jo Lindqvist, 10:35 AM")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);

  // Saving without a change keeps the approval.
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("button", { name: "Save summary" }).click();
  await expect(page.getByRole("heading", { name: "Summary for the vet" })).toBeFocused();
  await expect(page.getByText("Jo Lindqvist, 10:35 AM")).toBeVisible();

  // The owner can still call with news, and a changed summary needs a new approval.
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Allergies").fill("Shellfish");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByLabel("Allergies")).toHaveValue("Shellfish");
  await page.getByRole("button", { name: "Save summary" }).click();
  await expect(page.getByText("Jo Lindqvist, 10:35 AM")).toHaveCount(0);
  // Whoever writes the plan must see the allergy before anyone approves it.
  await page.getByRole("link", { name: "Open visit" }).click();
  await expect(section(page, "Plan")).toContainText("In an intake that is not approved yet: Shellfish");
  await page.getByRole("link", { name: "Open the intake" }).click();
  await page.getByRole("button", { name: "Approve" }).click();

  await page.getByRole("link", { name: "Open visit" }).click();
  await expect(section(page, "Intake")).toContainText("Stiff after walks, worse this week.");
  await expect(section(page, "Plan")).toContainText("Allergies: Shellfish");
  await page.getByRole("link", { name: "Today" }).first().click();
  await expect(page.getByRole("link", { name: "1 intake to approve for today" })).toBeVisible();
});

test("without consent to AI, staff write the summary from the owner's answers", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto(`/clinic/intake/${visitId(113)}`);
  await expect(page.getByText("The owner did not agree to the use of AI")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await page.getByRole("button", { name: "Write summary" }).click();
  await expect(page.getByLabel("Problem", { exact: true })).toHaveValue("We want to talk about the blood results.");
  await page.getByLabel("Problem", { exact: true }).fill("Blood results.");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Discard changes" }).click();
  await expect(page.getByRole("heading", { name: "Summary for the vet" })).toBeFocused();
  await page.getByRole("button", { name: "Write summary" }).click();
  await page.getByRole("button", { name: "Save summary" }).click();
  await expect(page.getByText("Your team wrote this.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve" })).toBeVisible();
});

test("asking the owner for more puts the intake on hold", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto(`/clinic/intake/${MOOSE}`);
  await page.getByRole("button", { name: "Ask owner for more" }).click();
  await page.getByRole("button", { name: "Send question" }).click();
  await expect(page.getByLabel("Your question")).toHaveAccessibleDescription(/Enter your question/);
  await page.getByLabel("Your question").fill("Does he still get carprofen?");
  await page.getByRole("button", { name: "Send question" }).click();
  await expect(page.getByText("Intake waiting on owner")).toBeVisible();
  await expect(section(page, "Asked the owner")).toContainText("Does he still get carprofen?");
  await expect(page.getByRole("button", { name: "Ask owner for more" })).toBeFocused();

  // Neither a second question nor a change to the summary clears what the owner still has to answer.
  await page.getByRole("button", { name: "Ask owner for more" }).click();
  await page.getByLabel("Your question").fill("Which leg is it?");
  await page.getByRole("button", { name: "Send question" }).click();
  await expect(section(page, "Asked the owner").getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("How long").fill("Three days");
  await page.getByRole("button", { name: "Save summary" }).click();
  await expect(page.getByText("Intake waiting on owner")).toBeVisible();
});

test("a clinic admin reads an intake but cannot approve it", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(`/clinic/intake/${MOOSE}`);
  await expect(page.getByRole("heading", { name: "Summary for the vet" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("button")).toHaveCount(0);
});

test("a vet runs a visit in the clinic, from the exam to the summary the owner gets", async ({ page }) => {
  await signInAs(page, "vet");
  await openVisit(page, ROCKET);
  await expect(section(page, "What the rules allow")).toContainText("the limits for video visits do not apply");

  await addMedicine(page, { days: "30", refills: "2", group: "Antibiotics and other antimicrobials" });
  await page.getByRole("button", { name: "Complete visit" }).click();
  await expect(page.getByText("Save your changes to the plan first.")).toBeVisible();
  await page.getByLabel("Next check").fill("2027-01-21");
  await page.getByLabel("Watch for").fill("Bleeding\nLicking the paw");
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByText("Done. The demo does not save changes")).toBeVisible();

  const vcpr = section(page, "Relationship (VCPR)");
  await expect(vcpr).toContainText("Jan 12, 2028");
  await vcpr.getByRole("button", { name: "Record in-person exam" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Not now" }).click();
  await expect(vcpr.getByRole("button", { name: "Record in-person exam" })).toBeFocused();
  await vcpr.getByRole("button", { name: "Record in-person exam" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Record exam" }).click();
  await expect(vcpr).toContainText("Jan 14, 2028");
  await expect(vcpr.getByRole("heading")).toBeFocused();

  await page.getByRole("button", { name: "Complete visit" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Complete visit" }).click();
  await expect(page.getByText("The visit with Rocket is complete.")).toBeFocused();

  const summary = section(page, "Owner summary");
  await summary.getByRole("button", { name: "Generate owner summary" }).click();
  await expect(summary.getByLabel("What we found")).toHaveValue(/Cut of about 1.5 cm/);
  await expect(summary.getByLabel("Call us if you see")).toHaveValue("Bleeding\nLicking the paw");
  await expect(summary).toContainText("January 21, 2027");
  await expect(summary).toContainText("For 30 days, 2 refills");
  // The owner must get the plan as it is now, not as it was when the draft was made.
  await page.getByLabel("Next check").fill("2027-01-28");
  await summary.getByRole("button", { name: "Approve and send" }).click();
  await expect(summary.getByText("Save your changes to the plan first.")).toBeVisible();
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(summary.getByText("Save your changes to the plan first.")).toHaveCount(0);
  await expect(summary).toContainText("January 28, 2027");
  // A sign that comes later is not in the draft, so the vet is told.
  await page.getByLabel("Watch for").fill("Bleeding\nLicking the paw\nSwelling");
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(summary.getByRole("heading", { name: "In the plan, but not in this summary" })).toBeVisible();
  await expect(summary.getByRole("listitem").filter({ hasText: "Swelling" })).toBeVisible();
  await expect(summary.getByRole("listitem").filter({ hasText: "Bleeding" })).toHaveCount(0);
  await summary.getByRole("button", { name: "Approve and send" }).click();
  await expect(summary.getByLabel("Headline")).toHaveAccessibleDescription("Enter a headline for the owner.");
  await summary.getByLabel("Headline").fill("Rocket’s cut is clean");
  await summary.getByRole("button", { name: "Approve and send" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Approve and send" }).click();

  await expect(summary.getByRole("heading", { name: "Rocket’s cut is clean" })).toBeVisible();
  await expect(summary).toContainText("Dr. Anika Patel, 10:35 AM");
  await expect(page.getByLabel("Your notes")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save plan" })).toHaveCount(0);

  await page.getByRole("link", { name: "Today" }).first().click();
  await expect(page.getByRole("region", { name: /^Done/ }).getByRole("link", { name: "Rocket" })).toBeVisible();
});

test("a plan cannot go past the limits, and a stricter path takes the prescription away", async ({ page }) => {
  await signInAs(page, "vet");
  await openVisit(page, WILLOW);
  const rules = section(page, "What the rules allow");
  const plan = section(page, "Plan");
  await expect(rules).toContainText("Up to 14 days");
  await expect(plan).toContainText("Not confirmed by the owner: Sulfa medicines");
  await expect(plan).toContainText("Weight on record: 27 kg");
  // Nothing to tell the owner before the visit has started.
  await expect(page.getByRole("heading", { name: "Owner summary" })).toHaveCount(0);

  await addMedicine(page, { days: "15", refills: "2", group: "Antibiotics and other antimicrobials" });
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(plan.getByLabel("Days of supply")).toHaveAccessibleDescription(/more than the rules allow/);
  await expect(plan.getByLabel("Refills")).toHaveAccessibleDescription(/more refills than the rules allow/);
  await expect(plan.getByLabel("Drug class")).toHaveAccessibleDescription(/exam in person/);
  await plan.getByLabel("Days of supply").fill("14");
  await plan.getByLabel("Refills").fill("1");
  await plan.getByLabel("Drug class").selectOption("None of these");
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByText("Done. The demo does not save changes")).toBeVisible();

  await rules.getByRole("button", { name: "Choose stricter path" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "Use this path" }).click();
  await expect(panel.getByText("Choose a path.")).toBeVisible();
  await expect(panel.getByLabel("Reason")).toHaveAccessibleDescription(/Enter the reason/);
  await expect(panel.getByRole("radio")).toHaveCount(4);
  await panel.getByLabel("Examine by video, no prescribing").check();
  await panel.getByLabel("Reason").fill("The picture is too dark.");
  await panel.getByRole("button", { name: "Use this path" }).click();

  await expect(rules).toContainText("Dr. Anika Patel chose: Examine by video, no prescribing");
  await expect(rules).toContainText("The rules allowed: Examine by video and prescribe.");
  await expect(rules.getByRole("button", { name: "Choose stricter path" })).toBeFocused();
  await expect(plan.getByLabel("Medicine and strength")).toHaveAccessibleDescription(/does not allow prescribing/);
  await expect(plan.getByRole("button", { name: "Add medicine" })).toHaveCount(0);

  await page.getByRole("button", { name: "Start visit" }).click();
  await page.getByRole("button", { name: "Complete visit" }).click();
  await expect(page.getByText("The plan goes past what the rules allow")).toBeVisible();
  await plan.getByRole("button", { name: "Remove medicine 1" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(plan.getByText("The rules do not allow a prescription in this visit.")).toBeFocused();
  await expect(plan.getByRole("button", { name: "Add medicine" })).toHaveCount(0);
  await page.getByRole("button", { name: "Save plan" }).click();
  await page.getByRole("button", { name: "Complete visit" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Complete visit" }).click();
  await expect(section(page, "Relationship (VCPR)")).toContainText("Jan 14, 2027");
});

test("a vet without a license where the pet lives can only advise", async ({ page }) => {
  await signInAsReyes(page);
  await page.goto(`/clinic/visits/${visitId(126)}`);
  const rules = section(page, "What the rules allow");
  await expect(rules).toContainText("General advice only");
  await expect(rules).toContainText("Dr. Marcus Reyes has no license for Arizona, where the pet lives.");
  await expect(section(page, "Plan").getByRole("button", { name: "Add medicine" })).toHaveCount(0);
  // The visit is next week.
  await expect(page.getByRole("button", { name: "Start visit" })).toHaveCount(0);
});

test("the rules follow the vet who does the visit, not the one it was booked with", async ({ page }) => {
  await signInAsReyes(page);
  await page.goto(`/clinic/visits/${WILLOW}`);
  const rules = section(page, "What the rules allow").filter({ visible: true });
  await expect(rules).toContainText("The rules were not checked for Dr. Marcus Reyes on this day");
  await expect(rules).toContainText("Exam in the clinic needed");
  await expect(section(page, "Plan").getByRole("button", { name: "Add medicine" })).toHaveCount(0);
  await page.goto(`/clinic/visits/${WILLOW}/room`);
  await expect(rules).toContainText("Exam in the clinic needed");
  await expect(rules).not.toContainText("prescribe");
});

test("an exam can still be recorded once the visit is complete", async ({ page }) => {
  await signInAsReyes(page);
  await openVisit(page, ROCKET);
  await page.getByRole("button", { name: "Complete visit" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("You can still record one afterwards.");
  await page.getByRole("alertdialog").getByRole("button", { name: "Complete visit" }).click();
  const vcpr = section(page, "Relationship (VCPR)");
  await vcpr.getByRole("button", { name: "Record in-person exam" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("It counts from Jan 14, 2027");
  await page.getByRole("alertdialog").getByRole("button", { name: "Record exam" }).click();
  await expect(vcpr).toContainText("Jan 14, 2028");
});

test("a summary that was never sent stays on Today until it is", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic");
  await expect(page.getByRole("link", { name: "3 summaries to approve" })).toBeVisible();
  const waiting = page.getByRole("region", { name: /^Needs approval/ });
  await expect(waiting.getByRole("article").filter({ hasText: "Clover" })).toContainText("Wed, Jan 13, 10:30 AM PST");
  await waiting.getByRole("link", { name: "Clover" }).click();
  const summary = section(page, "Owner summary");
  await summary.getByRole("button", { name: "Approve and send" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Approve and send" }).click();
  await page.getByRole("link", { name: "Today" }).first().click();
  await expect(page.getByRole("link", { name: "2 summaries to approve" })).toBeVisible();
  await expect(waiting.getByRole("link", { name: "Clover" })).toHaveCount(0);
});

test("a visit opens without the record when the owner no longer shares it", async ({ page }) => {
  for (const role of ["vet", "front_desk"] as const) {
    await signInAs(page, role);
    await page.goto(`/clinic/visits/${WHISKERS}`);
    await expect(page.getByRole("heading", { name: "Whiskers’s visit" })).toBeVisible();
    await expect(page.getByText("The owner does not share this pet’s records with your clinic")).toBeVisible();
    await expect(page.getByLabel("Your notes")).toHaveCount(0);
  }
  await expect(section(page, "Payment")).toContainText("Visa ending in 6641");
  await expect(page.getByRole("button", { name: "Refund" })).toBeVisible();
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 800 });
    await expectFitsAndIsAccessible(page, width);
  }
});

test("a visit that moves to another vet loses its decision", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(`/clinic/visits/${WILLOW}`);
  await expect(section(page, "What the rules allow")).toContainText("Up to 14 days");
  await page.getByRole("link", { name: "Calendar" }).click();
  const panel = page.getByRole("dialog");
  await page.getByRole("main").getByRole("button", { name: /^Willow/ }).first().click();
  await panel.getByRole("button", { name: "Move visit" }).click();
  await panel.getByLabel("Vet").selectOption("Dr. Marcus Reyes");
  await panel.getByRole("button", { name: "Move visit" }).click();
  await expect(panel).toHaveCount(0);
  await page.getByRole("main").getByRole("button", { name: /^Willow/ }).first().click();
  await panel.getByRole("link", { name: "Open visit" }).click();
  await expect(section(page, "What the rules allow")).toContainText("The rules were not checked for Dr. Marcus Reyes on this day");
  await expect(section(page, "What the rules allow")).toContainText("Exam in the clinic needed");
});

test("the notes stay when the vet looks something up in the record", async ({ page }) => {
  await signInAs(page, "vet");
  await openVisit(page, WILLOW);
  await page.getByLabel("Your notes").fill("Soft belly.");
  await page.getByRole("link", { name: "See 1 item that is not confirmed" }).click();
  await expect(page.getByRole("heading", { name: "Not confirmed yet" })).toBeInViewport();
  await page.goBack();
  await expect(page.getByLabel("Your notes")).toHaveValue("Soft belly.");
});

test("a nurse drafts notes and plans, but does not run the visit or write to the owner", async ({ page }) => {
  await signInAs(page, "nurse");
  await openVisit(page, JUNIPER);
  await expect(page.getByRole("button", { name: "Save plan" })).toBeVisible();
  for (const name of ["Complete visit", "Choose stricter path", "Write owner summary"]) {
    await expect(page.getByRole("button", { name })).toHaveCount(0);
  }
  await expect(page.getByRole("link", { name: "Open video room" })).toHaveCount(0);
  await page.goto(`/clinic/visits/${visitId(4)}`);
  await expect(section(page, "Owner summary")).toContainText("It waits for a vet to approve it.");
  await expect(page.getByRole("button", { name: "Approve and send" })).toHaveCount(0);
});

test("a clinic admin only reads, and front desk gets nothing clinical", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(`/clinic/visits/${ROCKET}`);
  await expect(page.getByText("Cut of about 1.5 cm")).toBeVisible();
  await expect(page.getByRole("main").getByRole("textbox")).toHaveCount(0);

  await signInAs(page, "front_desk");
  await page.goto(`/clinic/visits/${ROCKET}`);
  await expect(page.getByText("Your role does not include medical records.")).toBeVisible();
  // Not in the page's data either.
  expect(await page.content()).not.toContain("Cut of about 1.5 cm");
  await page.goto(`/clinic/intake/${MOOSE}`);
  await expect(page.getByRole("heading", { name: "Your role can’t open Intake" })).toBeVisible();
});

test("a visit booked in this tab explains why it is empty, and an unknown one is not found", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto(`/clinic/visits/${visitId(999)}`);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();

  await signInAs(page, "front_desk");
  await page.goto("/clinic/calendar");
  await page.getByRole("button", { name: "Book a visit" }).click();
  const panel = page.getByRole("dialog");
  await panel.getByLabel("Patient").fill("shadow");
  await panel.getByRole("button", { name: /^Shadow/ }).click();
  await panel.getByLabel("Service").selectOption("Sick visit, In clinic, 30 min");
  await panel.getByLabel("Vet").selectOption("Dr. Anika Patel");
  await panel.getByLabel("Time").selectOption("3:15 PM");
  await panel.getByLabel("Reason for the visit").fill("Swollen ear");
  await panel.getByRole("button", { name: "Book visit" }).click();
  await page.getByRole("main").getByRole("button", { name: /^Shadow/ }).click();
  await panel.getByRole("link", { name: "Open visit" }).click();
  await expect(page.getByRole("heading", { name: "Shadow’s visit is only in this tab" })).toBeVisible();
});

for (const width of [1280, 768, 375]) {
  test(`the intake and the workspace fit and are accessible at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await signInAs(page, "vet");
    for (const path of ["/clinic/intake", `/clinic/intake/${MOOSE}`, `/clinic/visits/${WILLOW}`]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectFitsAndIsAccessible(page, width);
    }
    const rules = section(page, "What the rules allow");
    if (width >= 1280) {
      await expect(rules).toBeVisible();
      await expect(page.getByRole("tab")).toHaveCount(0);
      return;
    }
    await expect(rules).toBeHidden();
    await expect(section(page, "Plan")).toContainText("No confirmed allergies on record.");
    await expect(async () => {
      await page.getByRole("tab", { name: "Notes and plan" }).focus();
      await page.keyboard.press("ArrowLeft");
      await expect(rules).toBeVisible({ timeout: 500 });
    }).toPass();
    await expectFitsAndIsAccessible(page, width);
    await page.getByRole("tab", { name: "Patient" }).click();
    await expect(page.getByRole("heading", { name: "Recent records" })).toBeVisible();
    await expectFitsAndIsAccessible(page, width);
  });
}
