import { expect, type Page, test } from "@playwright/test";
import { expectFitsAndIsAccessible, signInAs } from "./helpers";

const patient = (number: number) => `/clinic/patients/70000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const PEPPER = patient(10);
const WILLOW = patient(13);
const SAFFRON = patient(15);
const NO_CONSENT = patient(22);

const importFile = (page: Page, content: string | Buffer, name = "clients.csv") =>
  page.locator("input[type=file]").setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(content) });

test("patients are searched by pet, owner, phone and microchip", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/patients");
  const search = page.getByLabel("Search patients");
  const rows = page.getByRole("main").getByRole("listitem");
  await expect(page.getByText("21 patients shown")).toBeVisible();
  await expect(rows.filter({ hasText: "Whiskers" })).toHaveCount(0);

  // Typed key by key, because each key changes the list and the URL.
  await search.pressSequentially("jose alv", { delay: 30 });
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Pascal");
  for (const query of ["(602) 555-0113", "999 000 000 100 137", "fischer"]) {
    await search.fill(query);
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText("Willow");
  }

  await search.fill("nobody");
  await expect(page.getByRole("heading", { name: "No patients match this search" })).toBeVisible();
  await page.getByRole("button", { name: "Show all patients" }).click();
  await expect(search).toBeFocused();
  await expect(rows).toHaveCount(21);

  await search.fill("grace");
  await expect(page).toHaveURL(/\?q=grace$/);
  await expect(rows).toHaveCount(2);
  await page.getByRole("navigation", { name: "Clinic console" }).getByRole("link", { name: "Patients" }).click();
  await expect(rows).toHaveCount(21);
  await expect(search).toHaveValue("");
});

test("an unconfirmed item is kept out of the facts and the timeline", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto(PEPPER);
  const allergies = page.getByRole("region", { name: "Allergies" });
  await expect(allergies).toContainText("Penicillin");
  await expect(allergies).not.toContainText("Chicken");
  await expect(page.getByRole("region", { name: "Current medicines" })).not.toContainText("Meloxicam");

  const timeline = page.getByRole("region", { name: "Timeline" });
  await expect(timeline.getByRole("listitem")).toHaveCount(7);
  await expect(timeline).not.toContainText("Chicken");
  await expect(timeline.getByRole("listitem").filter({ hasText: "Penicillin" })).toContainText(
    "From an owner’s filepepper-records.pdf, page 3“ALLERGIES: penicillin (hives)”Owner confirmed Oct 4, 2026",
  );
  const waiting = page.getByRole("region", { name: "Not confirmed yet" });
  await expect(waiting.getByRole("listitem")).toHaveCount(2);
  await expect(waiting.getByText("Not confirmed", { exact: true })).toHaveCount(2);

  await page.goto(WILLOW);
  await expect(allergies).toContainText("None confirmed yet.");
  await expect(allergies).not.toContainText("None on record");
  await allergies.getByRole("link", { name: "See 1 item that is not confirmed" }).click();
  await expect(waiting).toBeInViewport();
});

test("front desk sees the owner but no medical record, not even in the page source", async ({ page }) => {
  await signInAs(page, "front_desk");
  const response = await page.goto(PEPPER);
  await expect(page.getByRole("link", { name: "+1 415 555 0110" })).toHaveAttribute("href", "tel:+14155550110");
  await expect(page.getByText(/^Your role does not include medical records/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Timeline" })).toHaveCount(0);
  expect(await response?.text()).not.toContain("Penicillin");
});

test("a pet without the owner's consent, or an unknown one, is not found", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  for (const url of [NO_CONSENT, "/clinic/patients/nope"]) {
    await page.goto(url);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(page.getByText("Whiskers")).toHaveCount(0);
  }
});

test("the rules show an answer for every question, and a source for each checked one", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic/settings/rules");
  const home = page.getByRole("region", { name: "Your clinic: California" });
  await expect(home.getByRole("term")).toHaveCount(10);
  await expect(home).toContainText("12 months after an exam in person, 6 months after a video exam");
  await expect(home.getByRole("link")).toHaveCount(2);
  await expect(home.getByText("No checked rule, strictest answer used")).toHaveCount(8);

  await page.getByText("Arizona", { exact: true }).click();
  await expect(page.getByText("Up to 14 days")).toBeVisible();
  await page.getByText("Nevada", { exact: true }).click();
  await expect(page.getByRole("link", { name: /21 CFR/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "I have read these rules" })).toHaveCount(0);
});

test("a file is imported: columns, dry run with an error report, history", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings/imports");
  await page.getByRole("button", { name: "Try it with a sample file" }).click();
  await expect(page.getByRole("heading", { name: "Match the columns" })).toBeFocused();
  await expect(page.getByText("Import step 2 of 3")).toBeVisible();
  await expect(page.getByLabel("Pet’s name")).toHaveAccessibleDescription("First row: Maple");
  await expect(page.getByLabel("Weights are in")).toHaveValue("lb");

  // One column for two things is refused until either one changes.
  await page.getByLabel("Breed").selectOption("Species");
  await page.getByRole("button", { name: "Check the file" }).click();
  await expect(page.getByLabel("Breed")).toHaveAccessibleDescription(/already used for something else/);
  await page.getByLabel("Species").selectOption("Not in this file");
  await expect(page.getByLabel("Species")).toHaveAccessibleDescription(/^Choose the column that holds this\./);
  await expect(page.getByText("already used for something else")).toHaveCount(0);
  await page.getByLabel("Species").selectOption("Species");
  await page.getByLabel("Breed").selectOption("Breed");
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Check the file" }).click();

  await expect(page.getByRole("heading", { name: "Check the result" })).toBeFocused();
  await expect(page.getByRole("listitem").filter({ hasText: "Maple" })).toContainText("Born Apr 12, 202128.35 kg");
  const problems = page.getByRole("region", { name: "Rows that will not be added" }).getByRole("listitem");
  await expect(problems).toHaveCount(4);
  await expect(problems.first()).toContainText("Row 7Phone555-0174Enter the full number with its area code");

  await expect(page.getByRole("region", { name: "Rows that will be skipped" })).toContainText("Row 6Pepper");

  await page.getByRole("button", { name: "Change the columns" }).click();
  await page.getByLabel("Weights are in").selectOption("Kilograms");
  await page.getByRole("button", { name: "Check the file" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Maple" })).toContainText("62.5 kg");

  await page.getByRole("button", { name: "Add 5 patients" }).click();
  await expect(page.getByRole("heading", { name: "5 patients added" })).toBeFocused();
  const latest = page.getByRole("region", { name: "Earlier imports" }).getByRole("listitem").first();
  await expect(latest).toContainText("patients-sample.csvDana Whitfield5 added1 skipped4 rows with problems");
  await latest.getByText("Show the problems").click();
  await expect(latest).toContainText("Row 10Microchip9.99E+14");
});

test("a file that cannot be imported says why, and the next one can", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings/imports");
  await expect(page.getByRole("button", { name: "Choose a CSV file" })).toBeEnabled();
  const error = page.getByRole("main").getByRole("alert");
  await importFile(page, "PK\x03\x04\0\0", "clients.xlsx");
  await expect(error).toHaveText(/^This is not a CSV file/);
  await importFile(page, "Owner,Pet\n");
  await expect(error).toHaveText(/^This file has no patients/);

  await importFile(page, "Who;Contact;Animal name;Kind\nJosé;jose@example.com;Bibi;Horse\n");
  await expect(page.getByLabel("Pet’s name")).toHaveAccessibleDescription("First row: Bibi");
  await page.getByRole("button", { name: "Check the file" }).click();
  await expect(page.getByLabel("Owner’s name or first name")).toBeFocused();
  await expect(page.getByLabel("Email")).toHaveAccessibleDescription("Choose a column for the email, the phone or both.");
  await page.getByLabel("Owner’s name or first name").selectOption("Who");
  await page.getByLabel("Email").selectOption("Contact");
  await page.getByLabel("Species").selectOption("Kind");
  await page.getByRole("button", { name: "Check the file" }).click();
  await expect(page.getByText("Enter dog, cat, rabbit, bird, reptile, small mammal or other.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Nothing to add" })).toBeDisabled();
});

test("Ctrl+K finds a patient or a screen from the keyboard", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto("/clinic");
  await expect(page.getByRole("navigation", { name: "Clinic console" })).toBeVisible();
  const search = page.getByRole("dialog", { name: "Search" });
  const box = search.getByRole("searchbox");
  await page.getByRole("button", { name: "Search" }).focus();
  await page.keyboard.press("Control+k");
  await expect(box).toBeFocused();
  // Only the screens this role can open.
  await expect(search.getByRole("link", { name: "Reports" })).toHaveCount(0);

  await page.keyboard.type("pe");
  await expect(search.getByRole("link").first()).toContainText("Peanut");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(search.getByRole("link", { name: /^Pearl/ })).toBeFocused();
  await expectFitsAndIsAccessible(page, 1280);
  await page.keyboard.press("Escape");
  await expect(search).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Search" })).toBeFocused();

  // Enter straight after typing, before the results are there.
  await page.keyboard.press("Control+k");
  await page.keyboard.type("555 0113");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Willow" })).toBeVisible();
  await expect(search).toHaveCount(0);

  await page.keyboard.press("Control+k");
  await expect(box).toHaveValue("");
  await page.keyboard.type("nothing like this");
  await expect(search.getByText(/^Nothing matches “nothing like this”/)).toBeVisible();
  await box.fill("follow");
  await expect(search.getByText("Searching…")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: /^Follow-ups/ })).toBeVisible();
});

test("the search keys wait for new results, and a failed search can be tried again", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic");
  await page.getByRole("button", { name: "Search" }).click();
  const box = page.getByRole("searchbox", { name: "Search patients and screens" });
  const results = page.getByRole("dialog").getByRole("link");
  await box.fill("pe");
  await expect(results.first()).toContainText("Peanut");

  // Down before the new results are there must not land on an old one.
  await page.route("**/clinic", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });
  await box.fill("pepp");
  await page.keyboard.press("ArrowDown");
  await expect(box).toBeFocused();
  await expect(results).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await expect(results.first()).toBeFocused();
  await page.unroute("**/clinic");

  await page.route("**/clinic", (route) => route.abort());
  await box.fill("willow");
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(/^The search did not work/);
  await page.unroute("**/clinic");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(results.first()).toContainText("Willow");
  await expect(box).toBeFocused();
});

test("a long search leads to the full list", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic/patients?q=grace");
  await expect(page.getByText("2 patients shown")).toBeVisible();
  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("searchbox", { name: "Search patients and screens" }).fill("a");
  await page.getByRole("link", { name: /^See all \d+ matching patients$/ }).click();
  await expect(page).toHaveURL(/\?q=a$/);
  await expect(page.getByLabel("Search patients")).toHaveValue("a");
});

const PAGES = ["/clinic/patients", "/clinic/patients?q=nobody", PEPPER, SAFFRON, "/clinic/settings/imports", "/clinic/settings/rules"];
for (const width of [1280, 768, 375]) {
  test(`every patient screen fits ${width}px and has no accessibility issues`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height: 800 });
    await signInAs(page, "clinic_admin");
    for (const url of PAGES) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectFitsAndIsAccessible(page, width);
    }
    await page.getByText("Arizona", { exact: true }).click();
    await expectFitsAndIsAccessible(page, width);

    await page.goto("/clinic/settings/imports");
    await page.getByRole("button", { name: "Try it with a sample file" }).click();
    await expect(page.getByRole("heading", { name: "Match the columns" })).toBeVisible();
    await expectFitsAndIsAccessible(page, width);
    await page.getByRole("button", { name: "Check the file" }).click();
    await expect(page.getByRole("heading", { name: "Check the result" })).toBeVisible();
    await expectFitsAndIsAccessible(page, width);

    await page.getByRole("button", { name: "Search" }).click();
    await page.getByRole("searchbox", { name: "Search patients and screens" }).fill("pe");
    await expect(page.getByRole("dialog").getByRole("link", { name: /^Peanut/ })).toBeVisible();
    await expectFitsAndIsAccessible(page, width);
  });
}

test("the record gathers everything the team did for a patient, by role", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto(PEPPER);
  await expect(page.getByRole("region", { name: "Relationship (VCPR)" })).toContainText("Valid until");
  await expect(page.getByRole("region", { name: "Visits" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("region", { name: "Reminders in the next 30 days" })).toContainText("Recheck after a sick visit");
  await expect(page.getByRole("region", { name: "Follow-ups" })).toContainText("Won");
  await expectFitsAndIsAccessible(page, 1280);
  await page.getByRole("region", { name: "Referrals" }).getByRole("link", { name: /Golden Gate Veterinary Imaging/ }).click();
  await expect(page).toHaveURL(/\/clinic\/referrals\/.+/);
  await page.goto(PEPPER);
  await page.getByRole("link", { name: "Create estimate" }).click();
  await expect(page.getByRole("heading", { name: "New estimate for Pepper" })).toBeVisible();

  await signInAs(page, "front_desk");
  const response = await page.goto(PEPPER);
  await expect(page.getByRole("region", { name: "Estimates for Pepper" })).toContainText("$1,385.00");
  for (const name of ["Relationship (VCPR)", "Referrals", "Reminders in the next 30 days"]) {
    await expect(page.getByRole("region", { name })).toHaveCount(0);
  }
  await expect(page.getByRole("link", { name: "Create estimate" })).toHaveCount(0);
  expect(await response?.text()).not.toContain("Golden Gate Veterinary Imaging");
});
