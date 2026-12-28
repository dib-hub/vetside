import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PET, VISIT } from "@/lib/sample-ids";
import { expect, fitsScreen, open, test } from "./demo";

const checkScreen = async (page: Page) => {
  await fitsScreen(page);
  // Tried again for a moment, because a dialog fades in and a refresh swaps the page title.
  await expect(async () => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  }).toPass({ timeout: 5000 });
};
const addPet = async (page: Page, name: string) => {
  await open(page, "/app/pets/new");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Kind of animal").selectOption("dog");
  await page.getByRole("button", { name: "Add pet" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
};
/** Books a clinic exam and stops at the payment. */
const bookExam = async (page: Page) => {
  await open(page, "/app/book");
  await page.getByRole("radio", { name: /Clinic exam/ }).check({ force: true });
  await page.getByRole("button", { name: "Choose a time" }).click();
  await page.locator('label:has(input[name="time"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Reason for the visit").fill("Itchy ears");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByText(/We're holding this time/)).toBeVisible();
};

test("onboarding cannot be skipped, goes back, and saves what was accepted", async ({ page, demo }) => {
  await demo("new");
  for (const path of ["/app/pets/new", "/app/book", "/app/settings"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/app/onboarding");
  }
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
  await page.getByLabel("Your name").fill("Lee Park");
  await page.getByLabel("Country").selectOption("GB");
  await page.getByLabel("State or province").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Household name").fill("Park hoem");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Unit")).toHaveValue("kg"); // from the country

  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByLabel("Household name")).toHaveValue("Park hoem");
  await page.getByLabel("Household name").fill("Park home");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Mos");
  await page.getByLabel("Kind of animal").selectOption("rabbit");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Mos");
  await page.getByLabel("Name", { exact: true }).fill("Moss");
  await page.getByRole("button", { name: "Continue" }).click();

  // A clinic that is not here yet: invited once, still listed after a reload.
  await page.getByRole("button", { name: "My clinic is not here" }).click();
  await page.getByLabel("Clinic name").fill("Oak Vets");
  await page.getByLabel("Clinic email").fill("oak@example.com");
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByText(/oak@example.com. Invited on/)).toBeVisible();
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Send again Oak Vets" }).click();
  await expect(page.locator("main").getByText("Sent.")).toBeVisible();
  await page.getByRole("button", { name: "My clinic is not here" }).click();
  await page.getByLabel("Clinic name").fill("Oak");
  await page.getByLabel("Clinic email").fill("OAK@example.com");
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByText("You've already invited a clinic with this email.")).toBeVisible();

  const link = async (clinic: string) => {
    await page.getByLabel("Find your clinic").fill(clinic);
    await page.getByRole("button", { name: "Find", exact: true }).click();
    await page.getByRole("button", { name: `Link ${clinic}` }).click();
  };
  await link("Saguaro Pet Hospital");
  await expect(page.getByText("Share my pets' records with Saguaro Pet Hospital")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Unlink Saguaro Pet Hospital" }).click();
  await expect(page.getByRole("dialog")).toContainText("Moss will have no clinic until you choose one.");
  await page.getByRole("dialog").getByRole("button", { name: "Unlink" }).click();
  await expect(page.getByRole("button", { name: "Skip for now" })).toBeVisible();
  await link("Harbor Animal Clinic");

  await expect(page.getByText("Share my pets' records with Harbor Animal Clinic")).toBeVisible();
  await expect(page.getByRole("link", { name: "privacy notice" })).toHaveAttribute("href", "/legal/privacy");
  await expect(page.getByRole("link", { name: "terms", exact: true })).toHaveAttribute("target", "_blank");
  await checkScreen(page);
  await page.getByRole("checkbox", { name: /video visit terms/ }).check();
  await page.getByRole("checkbox", { name: /how AI is used/ }).check();
  await expect(page.getByRole("button", { name: "Finish" })).toBeDisabled();
  await page.getByRole("checkbox", { name: /I accept the terms/ }).check();
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page).toHaveURL("/app");

  await open(page, "/app/pets");
  await expect(page.getByRole("main").getByRole("link", { name: /Mos/ })).toHaveCount(1); // corrected, not added twice
  await open(page, "/app/settings");
  const terms = page.getByRole("listitem").filter({ hasText: "Terms and privacy notice" });
  await expect(terms).toContainText("version 1");
  await expect(terms.getByRole("button")).toHaveCount(0);
  await expect(page.getByText(/oak@example.com. Invited on/)).toBeVisible();
  await open(page, "/app/household");
  await expect(page.getByRole("heading", { level: 1, name: "Park home" })).toBeVisible();
});

test("the owner chooses which linked clinic looks after a pet", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/pets/${PET.olive}`);
  await page.getByLabel("Olive's clinic").selectOption({ label: "Saguaro Pet Hospital, Phoenix" });
  await expect(page.getByText("Valley Pet ER")).toBeVisible();
  await page.getByLabel("Olive's clinic").selectOption({ label: "Harbor Animal Clinic, San Diego" });
  await expect(page.getByText("Bayside 24h Pet Emergency")).toBeVisible();
  await checkScreen(page);

  await open(page, "/app/settings");
  await page.getByText("Link another clinic").click();
  const find = async (text: string) => {
    await page.getByLabel("Find your clinic").fill(text);
    await page.getByRole("button", { name: "Find", exact: true }).click();
  };
  await find("harbor");
  await expect(page.getByText("Already linked")).toBeVisible();
  await expect(page.getByRole("button", { name: "Link Harbor Animal Clinic", exact: true })).toHaveCount(0);
  await find("mission");
  await page.getByRole("button", { name: "Link Mission Hills Vets" }).click();

  // Two clinics are left, so nobody picks one for the pets.
  await page.getByRole("button", { name: "Unlink Harbor Animal Clinic" }).click();
  await expect(page.getByRole("dialog")).toContainText("Olive and Juniper will have no clinic until you choose one.");
  await page.getByRole("dialog").getByRole("button", { name: "Unlink" }).click();
  await expect(page.getByRole("button", { name: "Unlink Harbor Animal Clinic" })).toHaveCount(0);

  await open(page, `/app/check?pet=${PET.olive}`);
  for (const no of await page.getByRole("button", { name: /^No / }).all()) await no.click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Which clinic looks after Olive?" })).toBeVisible();
  await page.getByLabel("Olive's clinic").selectOption({ label: "Mission Hills Vets, San Diego" });
  await expect(page.getByLabel("Main problem")).toBeVisible();
  await open(page, `/app/pets/${PET.juniper}`);
  await expect(page.getByLabel("Juniper's clinic")).toHaveValue("");

  // With one clinic left there is nothing to choose.
  await open(page, "/app/settings");
  await page.getByRole("button", { name: "Unlink Mission Hills Vets" }).click();
  await expect(page.getByRole("dialog")).toContainText("Olive will move to Saguaro Pet Hospital.");
  await page.getByRole("dialog").getByRole("button", { name: "Unlink" }).click();
  await expect(page.getByRole("button", { name: "Unlink Mission Hills Vets" })).toHaveCount(0);
  await open(page, `/app/pets/${PET.juniper}`);
  await expect(page.getByText("Valley Pet ER")).toBeVisible();
  await expect(page.getByLabel("Juniper's clinic")).toHaveCount(0);
});

test("a deleted account is closed until the owner keeps it", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/settings");
  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Clinic exam for Juniper");
  await expect(dialog).not.toContainText("Video visit for Juniper"); // already cancelled
  await dialog.getByRole("button", { name: "Delete account" }).click();
  await expect(page).toHaveURL("/app");
  await expect(page.getByRole("heading", { name: "Your account is closed" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await checkScreen(page);
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download my data" }).click()]);
  expect(file.suggestedFilename()).toBe("my-data.json");
  for (const path of ["/app/book", "/app/share", `/app/visits/${VISIT.today}`]) {
    await page.goto(path);
    await expect(page).toHaveURL("/app");
  }
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Keep my account" }).click();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: "More" }).click();
  await page.getByRole("link", { name: /^Settings/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible(); // not sent home by an old redirect
  await open(page, "/app/share");
  await expect(page.getByText("Turned off")).toHaveCount(1);
});

test("a co-owner has the owner's rights, and leaving keeps the household's links", async ({ page, demo }) => {
  await demo("co-owner");
  await open(page, "/app/household");
  await expect(page.getByRole("button", { name: "Edit Priya N." })).toBeVisible();
  await expect(page.getByRole("button", { name: /Maya Torres/ })).toHaveCount(0); // the primary owner
  await open(page, "/app/settings");
  await page.getByRole("button", { name: "Delete account" }).click();
  await expect(page.getByRole("dialog")).toContainText("The pets stay with your household.");
  await page.getByRole("dialog").getByRole("button", { name: "Delete account" }).click();
  await page.getByRole("button", { name: "Keep my account" }).click();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await open(page, "/app/share");
  await expect(page.getByText("Active", { exact: true })).toBeVisible();
  await expect(page.getByText("Turned off")).toHaveCount(0);
});

test("household: rename, change access, and handle a waiting invite", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/household");
  await page.getByRole("button", { name: "Edit name" }).click();
  await page.getByLabel("Household name").fill("");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Please fill this in.")).toBeVisible();
  await page.getByLabel("Household name").fill("Rivers home");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Rivers home" })).toBeVisible();

  const dialog = page.getByRole("dialog");
  const priya = page.getByRole("listitem").filter({ hasText: "Priya N." });
  await page.getByRole("button", { name: "Edit Priya N." }).click();
  await expect(dialog.getByLabel("Last day of access")).not.toHaveValue("");
  await dialog.getByLabel("Last day of access").fill("2020-01-01");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("Choose today or a later day.")).toBeVisible();
  await dialog.getByLabel("Last day of access").fill("2035-03-01");
  await checkScreen(page);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(priya).toContainText("until Mar 1, 2035");
  await page.getByRole("button", { name: "Edit Priya N." }).click();
  await dialog.getByRole("radio", { name: /^Co-owner/ }).check({ force: true });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(priya).toContainText("Co-owner");
  await expect(priya).not.toContainText("until");

  const invite = async () => {
    await page.getByLabel("Their email").fill("jo@example.com");
    await page.getByRole("button", { name: "Send invite" }).click();
  };
  await invite();
  const jo = page.getByRole("listitem").filter({ hasText: "jo@example.com" });
  await expect(jo).toContainText("Invited on");
  await jo.getByRole("button", { name: "Send again jo@example.com" }).click();
  await expect(jo.getByText("Sent.")).toBeVisible();
  await fitsScreen(page);
  await invite();
  await expect(page.getByText("An invite is already waiting for this person.")).toBeVisible();
  await jo.getByRole("button", { name: "Cancel invite jo@example.com" }).click();
  await expect(dialog).toContainText("They haven't joined yet.");
  await dialog.getByRole("button", { name: "Cancel invite" }).click();
  await expect(jo).toHaveCount(0);
});

test("a new email waits, and the name and time zone reach other pages", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/settings");
  await page.getByLabel("Email", { exact: true }).fill("new@example.com");
  await page.getByLabel("Name", { exact: true }).fill("Maya Rivers");
  await page.getByLabel("Time zone").selectOption("America/New_York");
  await page.getByRole("button", { name: "Save profile" }).click();
  const waiting = page.getByText(/open the link we sent to new@example.com/);
  await expect(waiting).toBeVisible();
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue("maya@example.com");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.locator("form").getByText("Saved.", { exact: true })).toBeVisible();
  await expect(waiting).toBeVisible(); // the old address in the form does not cancel it
  await page.getByRole("button", { name: "Send again new@example.com" }).click();
  await expect(page.locator("main").getByText("Sent.")).toBeVisible();
  await checkScreen(page);
  await page.getByRole("button", { name: "Cancel the change" }).click();
  await expect(waiting).toHaveCount(0);

  await open(page, "/app/household");
  await expect(page.getByText("Maya Rivers")).toBeVisible();
  await open(page, `/app/visits/${VISIT.nextWeek}`);
  await expect(page.locator("main time").first()).toContainText(/E[SD]T/);
});

test("a type switched off adds no notification, and the export holds everything", async ({ page, demo }) => {
  await demo("empty");
  await open(page, "/app/settings");
  await page.getByLabel("Visits by In app").uncheck();
  await addPet(page, "Otis");
  await bookExam(page);
  await page.getByRole("button", { name: "Pay $85.00" }).click();
  await expect(page.getByText("You're booked")).toBeVisible();
  await open(page, "/app/notifications");
  await expect(page.getByText("Clinic exam is booked")).toHaveCount(0);

  await open(page, "/app/settings");
  await expect(page.getByLabel("Visits by In app")).not.toBeChecked();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download my data" }).click()]);
  const data = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(Object.keys(data)).toEqual(expect.arrayContaining(["symptom_checks", "clinics", "clinic_invites", "notification_choices", "notifications", "saved_cards"]));
  expect(data.clinics).toContainEqual(expect.objectContaining({ name: "Harbor Animal Clinic", linked: true }));
  expect(data.notification_choices.visits.in_app).toBe(false);
});

test("Notify me turns on push alerts for visits", async ({ page, demo }) => {
  await page.addInitScript(() => {
    let permission = "default";
    Object.defineProperty(window, "Notification", { value: { get permission() { return permission; }, requestPermission: async () => (permission = "granted") } });
  });
  await demo("full");
  await open(page, "/app/settings");
  await expect(page.getByLabel("Visits by Push")).not.toBeChecked();
  await page.getByRole("button", { name: "Notify me" }).click();
  await expect(page.getByText("Visit alerts are on.")).toBeVisible();
  await expect(page.getByLabel("Visits by Push")).toBeChecked();
});

test("a photo can be removed, and two-factor asks before it turns off", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/settings");
  const photo = await page.screenshot({ clip: { x: 0, y: 0, width: 20, height: 20 } });
  await page.getByLabel("Your photo").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: photo });
  await page.getByRole("button", { name: "Remove photo" }).waitFor();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.locator("form").getByText("Saved.", { exact: true })).toBeVisible();
  await open(page, "/app/settings");
  await page.getByRole("button", { name: "Remove photo" }).click();
  await expect(page.getByLabel("Your photo")).toBeFocused();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.locator("form").getByText("Saved.", { exact: true })).toBeVisible();
  await open(page, "/app/settings");
  await expect(page.getByRole("button", { name: "Remove photo" })).toHaveCount(0);

  const two = page.getByRole("switch", { name: "Authenticator app" });
  await two.click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(two).toBeChecked();
  await two.click();
  await page.getByRole("dialog").getByRole("button", { name: "Go back" }).click();
  await expect(two).toBeChecked();
  await two.click();
  await page.getByRole("dialog").getByRole("button", { name: "Turn off" }).click();
  await expect(two).not.toBeChecked();
});

test("a sitter sees the last day, and nothing after it", async ({ page, demo }) => {
  await demo("sitter");
  await open(page, "/app");
  await expect(page.getByText(/Torres home shares these with you until/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Biscuit" })).toHaveCount(0); // has died
  await demo("sitter-ended");
  await open(page, "/app");
  await expect(page.getByText("Ask Torres home to extend it.")).toBeVisible();
  await expect(page.getByText("One cup of dry food at 7 AM")).toHaveCount(0);
  await checkScreen(page);
});

test.describe("on an iPhone", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15" });
  test("the first booking paid on its own page offers the home screen", async ({ page, demo }) => {
    await demo("empty");
    await addPet(page, "Otis");
    await bookExam(page);
    await open(page, "/app/visits");
    await page.getByRole("link", { name: /Clinic exam/ }).first().click();
    await expect(page.getByText("Keep Vetside on your home screen")).toHaveCount(0);
    await page.getByRole("button", { name: "Pay $85.00" }).click();
    await expect(page.getByText("Keep Vetside on your home screen")).toBeVisible();
  });
});
