import { expect, test } from "@playwright/test";
import { DEMO_ROLES, type DemoRole, expectFitsAndIsAccessible, signInAs } from "./helpers";

const VET = "/clinic/settings/staff/20000000-0000-4000-8000-000000000002";
const OTHER_VET = "/clinic/settings/staff/20000000-0000-4000-8000-000000000003";
const TEMPLATE = "/clinic/settings/templates/50000000-0000-4000-8000-000000000001";
const KEPT = "Done. The demo does not save changes, so they may be gone when you come back.";

// Written out from the access table in docs/clinic-plan.md, not read from the code under test.
const ADMIN_ONLY = {
  "Clinic profile": "/clinic/settings/clinic-profile",
  "Locations and hours": "/clinic/settings/locations",
  "Services and prices": "/clinic/settings/services",
  "Staff and roles": "/clinic/settings/staff",
  Payments: "/clinic/settings/payments",
  "Emergency partner": "/clinic/settings/er-partner",
  Templates: "/clinic/settings/templates",
  "Audit log": "/clinic/settings/audit-log",
  Imports: "/clinic/settings/imports",
};
const SECTIONS_OPEN_TO: Record<Exclude<DemoRole, "clinic_admin">, string[]> = {
  vet: ["My profile", "Rules", "Notifications"],
  nurse: ["My profile", "Notifications"],
  front_desk: ["My profile", "Notifications"],
};

for (const role of DEMO_ROLES) {
  if (role === "clinic_admin") continue;
  test(`${role} sees and opens only their own settings`, async ({ page }) => {
    await signInAs(page, role);
    await page.goto("/clinic/settings");
    const links = page.getByRole("main").getByRole("listitem").getByRole("link");
    await expect(links).toHaveCount(SECTIONS_OPEN_TO[role].length);
    for (const name of SECTIONS_OPEN_TO[role]) await expect(links.filter({ hasText: name })).toBeVisible();

    for (const [name, url] of Object.entries({ ...ADMIN_ONLY, "Clinic setup": "/clinic/onboarding" })) {
      await page.goto(url);
      await expect(page.getByRole("heading", { name: `Your role can’t open ${name}` })).toBeVisible();
      await expect(page.getByRole("main").getByRole("textbox")).toHaveCount(0);
    }
    // A step of the setup must not send what its screen hides: the license numbers and the phones of the owners.
    for (const step of ["staff", "imports"]) {
      const response = await page.goto(`/clinic/onboarding/${step}`);
      await expect(page.getByRole("heading", { name: "Your role can’t open Clinic setup" })).toBeVisible();
      const sent = `${await response?.text()} ${await page.content()}`;
      for (const secret of ["DEMO-2041", "+14155550101"]) expect(sent, `${step} sends ${secret}`).not.toContain(secret);
    }
  });
}

test("a vet edits their own profile, but not their role, credentials, licenses or anyone else", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto(VET);
  for (const label of ["Role", "Credentials"]) await expect(page.getByLabel(label)).toHaveCount(0);
  await expect(page.getByRole("definition").filter({ hasText: "DVM" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add a license" })).toHaveCount(0);
  await expect(page.getByText("Only a clinic admin can change roles, credentials and licenses.")).toBeVisible();

  await page.getByLabel("Full name").fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByLabel("Full name")).toBeFocused();
  await expect(page.getByLabel("Full name")).toHaveAccessibleDescription("Enter a name.");
  await page.getByLabel("Full name").fill("Dr. Anika R. Patel");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(KEPT)).toBeVisible();

  await page.goto(OTHER_VET);
  await expect(page.getByRole("heading", { name: /^Your role can’t open/ })).toBeVisible();
  await expect(page.getByText("DEMO-3178")).toHaveCount(0);
});

test("the clinic profile explains a wrong field, and a new country clears the old region", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings/clinic-profile");
  // Juneau was on Pacific Time until 1980, so an old date gives it the wrong name.
  await expect(page.getByLabel("Time zone").locator("option[value='America/Juneau']")).toHaveText("Alaska Time (Juneau)");
  await page.getByLabel("Web address").fill("Harbor Lane");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByLabel("Web address")).toBeFocused();
  await expect(page.getByLabel("Web address")).toHaveAccessibleDescription(/lower-case letters/);

  await page.getByLabel("Web address").fill("harbor-lane-vets");
  await page.getByLabel("Country").selectOption("Canada");
  await expect(page.getByLabel("State or province")).toHaveValue("");
  await expect(page.getByLabel("Time zone")).toHaveValue("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByLabel("State or province")).toHaveAccessibleDescription("Choose a state or province.");

  await page.getByLabel("State or province").selectOption("Ontario");
  await page.getByLabel("Time zone").selectOption("America/Toronto");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(KEPT)).toBeVisible();
});

test("a new country takes the old region's errors with it", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings/clinic-profile");
  await page.getByLabel("Country").selectOption("Canada");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Choose a time zone.")).toBeVisible();
  await page.getByLabel("Country").selectOption("United Kingdom");
  await expect(page.getByLabel("Time zone")).toHaveValue("Europe/London");
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(KEPT)).toBeVisible();
});

test("a second license for the same region is refused until either one is corrected", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(OTHER_VET);
  const error = page.getByText("This region is already on the list.");
  const first = page.getByRole("group", { name: "License 1" }).getByLabel("Region");
  const second = page.getByRole("group", { name: "License 2" }).getByLabel("Region");
  await second.selectOption("California");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(second).toHaveAccessibleDescription("This region is already on the list.");
  await first.selectOption("Oregon");
  await expect(error).toHaveCount(0);

  await first.selectOption("California");
  await expect(error).toBeVisible();
  await page.getByRole("button", { name: "Remove license 1" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(error).toHaveCount(0);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(KEPT)).toBeVisible();
});

test("ticks and choices are still there after saving twice", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  const saveTwice = async () => {
    for (let time = 0; time < 2; time++) {
      await page.getByRole("button", { name: "Save changes" }).click();
      await expect(page.getByText(KEPT)).toBeVisible();
      await expect(page.getByText("Some fields need fixing.")).toHaveCount(0);
    }
  };

  await page.goto("/clinic/settings/payments");
  await page.getByLabel("After the visit").check();
  await saveTwice();
  await expect(page.getByLabel("After the visit")).toBeChecked();

  await page.goto(OTHER_VET);
  await page.getByLabel("Bird").check();
  await page.getByLabel("Cat", { exact: true }).uncheck();
  await page.getByLabel("French").check();
  await page.getByLabel("Show on the clinic page").uncheck();
  await saveTwice();
  await expect(page.getByLabel("Bird")).toBeChecked();
  await expect(page.getByLabel("Cat", { exact: true })).not.toBeChecked();
  await expect(page.getByLabel("French")).toBeChecked();
  await expect(page.getByLabel("Show on the clinic page")).not.toBeChecked();

  await page.goto("/clinic/settings/locations");
  const mission = page.getByRole("group", { name: "Location 1" });
  await mission.getByLabel("Sunday", { exact: true }).check();
  await mission.getByLabel("Sunday, opens at").fill("10:00");
  await saveTwice();
  await expect(mission.getByLabel("Sunday", { exact: true })).toBeChecked();
  await expect(mission.getByLabel("Sunday, opens at")).toHaveValue("10:00");
});

test("a logo must be an image, whatever its name says", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings/clinic-profile");
  const logo = page.getByRole("group", { name: "Logo" });
  const choose = async (name: string, content: string, encoding: BufferEncoding) => {
    const chooser = page.waitForEvent("filechooser");
    await logo.getByRole("button", { name: "Choose an image" }).click();
    await (await chooser).setFiles({ name, mimeType: "image/png", buffer: Buffer.from(content, encoding) });
  };
  await choose("notes.png", "not an image", "utf8");
  await expect(logo.getByRole("alert")).toHaveText("Choose a PNG, JPEG or WebP image of 20 MB or less.");
  await choose(
    "logo.png",
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );
  await expect(logo.getByRole("status")).toHaveText("Chosen: logo.png");
  await expect(logo.getByRole("alert")).toHaveCount(0);
});

test("a location cannot close before it opens, and correcting either field clears the error", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings/locations");
  const mission = page.getByRole("group", { name: "Location 1" });
  const error = mission.getByText("Enter an opening time and a later closing time.");
  await mission.getByLabel("Monday, closes at").fill("07:00");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(mission.getByLabel("Monday, closes at")).toHaveAccessibleDescription((await error.textContent()) ?? "");
  await mission.getByLabel("Monday, opens at").fill("06:00");
  await expect(error).toHaveCount(0);

  await mission.getByLabel("Monday, opens at").fill("09:00");
  await expect(error).toBeVisible();
  await mission.getByLabel("Monday", { exact: true }).uncheck();
  await expect(error).toHaveCount(0);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(KEPT)).toBeVisible();
});

test("a service is added and removed, and its deposit cannot pass its price", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings/services");
  await page.getByRole("button", { name: "Add a service" }).click();
  const added = page.getByRole("group", { name: "Service 5" });
  await added.getByLabel("Name").fill("Vaccine visit");
  await added.getByLabel("Price (USD)").fill("40");
  await added.getByLabel("Deposit (USD)").fill("50");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(added.getByLabel("Deposit (USD)")).toHaveAccessibleDescription(
    "The deposit cannot be more than the price.",
  );
  await added.getByLabel("Price (USD)").fill("60");
  await expect(page.getByText("The deposit cannot be more than the price.")).toHaveCount(0);

  await page.getByRole("button", { name: "Remove service 5" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Remove Service 5?" });
  await dialog.getByRole("button", { name: "Keep it" }).click();
  await expect(page.getByRole("button", { name: "Remove service 5" })).toBeFocused();
  await page.getByRole("button", { name: "Remove service 5" }).click();
  await expectFitsAndIsAccessible(page, 1280);
  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect(added).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add a service" })).toBeFocused();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(KEPT)).toBeVisible();
});

test("a clinic needs at least one service", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/onboarding/services");
  for (let left = 4; left > 0; left--) {
    await page.getByRole("button", { name: "Remove service 1" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
    await expect(page.getByRole("group", { name: /^Service/ })).toHaveCount(left - 1);
  }
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByText("Add at least one service.")).toBeVisible();
  await expect(page).toHaveURL(/services$/);
  await page.getByRole("button", { name: "Add a service" }).click();
  await expect(page.getByText("Add at least one service.")).toHaveCount(0);
});

test("an unfinished license does not block an invite for a role without one", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings/staff");
  await page.getByLabel("Email").fill("new.person@harborlane.example");
  await page.getByRole("button", { name: "Add a license" }).click();
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByLabel("License number")).toHaveAccessibleDescription("Enter the license number.");
  await page.getByLabel("Role").selectOption("Front desk");
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByText(/^new.person@harborlane.example is on the list/)).toBeVisible();
});

test("an invited vet's license is shown like everyone else's", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings/staff");
  await page.getByLabel("Email").fill("new.vet@harborlane.example");
  await page.getByRole("button", { name: "Add a license" }).click();
  await page.getByLabel("Region").selectOption("Nevada");
  await page.getByLabel("License number").fill("DEMO-9000");
  await page.getByLabel("Expires on").fill("2026-06-30");
  await page.getByRole("button", { name: "Send invite" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "new.vet@harborlane.example" });
  await expect(row).toContainText("Invited");
  await expect(row).toContainText("Nevada license expired Jun 30, 2026");
});

test("an admin invites a person once", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings/staff");
  const email = page.getByLabel("Email");
  await email.fill("Jo.Lindqvist@harborlane.example");
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(email).toHaveAccessibleDescription("Someone with this email is already on the list.");

  await email.fill("new.person@harborlane.example");
  await page.getByLabel("Role").selectOption("Front desk");
  await page.getByRole("button", { name: "Send invite" }).click();
  const list = page.getByRole("region", { name: "Staff", exact: true });
  await expect(list.getByRole("listitem").filter({ hasText: "new.person@harborlane.example" })).toContainText(
    "Front deskInvited",
  );
  await expect(email).toHaveValue("");
  await expect(page.getByRole("button", { name: "Send invite" })).toBeFocused();
});

test("setup cannot be published until the required steps are done", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings");
  await page.getByRole("link", { name: "Continue setup" }).click();
  await expect(page.getByText("6 of 9 steps done")).toBeVisible();
  await page.getByRole("link", { name: /^Publish your clinic page/ }).click();
  await expect(page.getByRole("button", { name: "Publish clinic page" })).toBeDisabled();

  await page.getByRole("link", { name: "Emergency partner" }).click();
  await page.getByLabel("Hospital name").fill("Example Emergency Hospital");
  await page.getByLabel("Phone").fill("415 555 0190");
  await page.getByLabel("Address").fill("300 Example Road, San Francisco, CA 94110");
  await page.getByRole("button", { name: "Save and continue" }).click();

  // Importing is optional, reading the rules is not.
  await expect(page.getByRole("heading", { level: 1, name: "Imports" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Rules" })).toBeVisible();
  await page.getByRole("link", { name: "All steps" }).click();
  await page.getByRole("link", { name: /^Publish your clinic page/ }).click();
  await expect(page.getByRole("button", { name: "Publish clinic page" })).toBeDisabled();
  await page.getByRole("link", { name: "Rules" }).click();
  await page.getByRole("button", { name: "I have read these rules" }).click();

  await page.getByRole("button", { name: "Publish clinic page" }).click();
  await expect(page.getByRole("heading", { name: "Setup is finished" })).toBeFocused();
  await page.getByRole("link", { name: "All steps" }).click();
  await expect(page.getByText("9 of 9 steps done")).toBeVisible();
});

test("a template takes only known fields, and the preview follows the message", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(TEMPLATE);
  const message = page.getByLabel("Message");
  const preview = page.getByRole("region", { name: "Preview" });
  await message.fill("Hello {{owner}}");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(message).toHaveAccessibleDescription(/not one we can fill in/);

  await message.fill("Hello ");
  await page.getByRole("button", { name: "Owner’s name" }).click();
  await expect(message).toHaveValue("Hello {{owner_name}}");
  await expect(preview).toContainText("Hello Grace Liu");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(KEPT)).toBeVisible();
});

test("the audit log is filtered by person, item and date", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings/audit-log");
  await expect(page.getByText("10 changes shown")).toBeVisible();
  await page.getByLabel("Person").selectOption("Dana Whitfield");
  await page.getByLabel("Item").selectOption("Service");
  await expect(page.getByText("2 changes shown")).toBeVisible();
  // Typed key by key, because each key changes the date and the URL.
  await page.getByLabel("From").click({ position: { x: 20, y: 20 } });
  await page.keyboard.type("01132027", { delay: 60 });
  await expect(page.getByLabel("From")).toHaveValue("2027-01-13");
  await expect(page.getByText("1 change shown")).toBeVisible();
  await expect(page.getByRole("main").getByRole("listitem")).toContainText("Jan 13, 2027, 1:05 PM PST");

  await page.getByLabel("From").fill("2027-01-14");
  await expect(page.getByRole("heading", { name: "No changes match these filters" })).toBeVisible();
  await page.getByRole("button", { name: "Show all changes" }).click();
  await expect(page.getByText("10 changes shown")).toBeVisible();
  await expect(page.getByLabel("Person")).toBeFocused();
  await expect(page.getByLabel("From")).toHaveValue("");

  await page.getByLabel("To", { exact: true }).fill("2027-01-08");
  await expect(page.getByText("1 change shown")).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 change shown")).toBeVisible();
  await expect(page.getByLabel("To", { exact: true })).toHaveValue("2027-01-08");
});

test("the audit log starts without filters when it is opened again", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings");
  const openLog = () => page.getByRole("link", { name: /^Audit log/ }).click();
  await openLog();
  await page.getByLabel("Person").selectOption("Dana Whitfield");
  await page.getByLabel("From").fill("2027-01-13");
  await expect(page.getByText("2 changes shown")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await openLog();
  await expect(page.getByText("10 changes shown")).toBeVisible();
  await expect(page.getByLabel("From")).toHaveValue("");
});

test("an unknown setting, person or template is not found", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  for (const url of ["/clinic/settings/nope", "/clinic/settings/staff/nope", "/clinic/settings/templates/nope"]) {
    await page.goto(url);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  }
});

const PAGES = ["/clinic/settings", ...Object.values(ADMIN_ONLY), OTHER_VET, TEMPLATE, "/clinic/onboarding"];
for (const width of [1280, 768, 375]) {
  test(`every setup screen fits ${width}px and has no accessibility issues`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height: 800 });
    await signInAs(page, "clinic_admin");
    for (const url of PAGES) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectFitsAndIsAccessible(page, width);
    }
  });
}
