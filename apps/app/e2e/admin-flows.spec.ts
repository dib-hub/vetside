import type { Page } from "@playwright/test";
import { CLINIC, sampleId } from "@/lib/sample-ids";
import { expect, fitsScreen, open, test } from "./demo";

test.use({ viewport: { width: 1280, height: 800 } });

const LAW = "https://law.example.gov/rule";
const PRESCRIBE = "Can medicine be prescribed by video?";
const DAYS = "Most days of medicine by video";
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

async function saveRule(page: Page, button: string, fill: () => Promise<void>) {
  await page.getByRole("button", { name: button, exact: true }).click();
  await fill();
  await page.getByLabel("Link to the law").fill(LAW);
  await page.getByRole("button", { name: "Save new version" }).click();
}

test("people without the role get page not found, and no clinic data", async ({ page, demo }) => {
  await demo("not-admin");
  for (const path of ["/admin", "/admin/rules", `/admin/clinics/${CLINIC.harbor}`, "/admin/break-glass"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "We can't find that page" })).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(0);
    expect(await page.content()).not.toMatch(/Harbor Animal Clinic|<title>[^<]*(Harbor|rules|glass)/);
  }
});

test("the overview shows limits and failures, and opens the clinics and the failures", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/admin");
  await expect(page.getByRole("meter", { name: "Emails today" })).toHaveAttribute("aria-valuetext", "84 of 100. Close to the free limit");
  await page.getByRole("link", { name: /^Webhooks/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "System" })).toBeVisible();
  await page.getByRole("navigation").getByRole("link", { name: "Clinics", exact: true }).click();
  await expect(page.getByRole("row", { name: /Mission Hills Vets/ }).getByText("Payment late")).toBeVisible();
  await expect(page.getByRole("row", { name: /Lakeside Cat Clinic/ }).getByText("Read-only")).toBeVisible();
});

test("a pause needs a reason, and ends where the clinic was before", async ({ page, demo }) => {
  await demo("full");
  const dialog = page.getByRole("dialog");
  for (const [id, before] of [[CLINIC.harbor, "Active"], [sampleId(14), "Setting up"]] as const) {
    await open(page, `/admin/clinics/${id}`);
    await page.getByRole("button", { name: "Pause clinic" }).click();
    await dialog.getByLabel("Reason").fill("short");
    await dialog.getByRole("button", { name: "Pause clinic" }).click();
    await expect(dialog.getByText("Write at least 10 characters")).toBeVisible();
    await expect(dialog.getByLabel("Reason")).toBeFocused();
    await dialog.getByLabel("Reason").fill("The owner asked us to stop for a month.");
    await dialog.getByRole("button", { name: "Pause clinic" }).click();
    await expect(page.locator("main header").getByText("Paused")).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await page.getByRole("button", { name: "Restore clinic" }).click();
    await dialog.getByLabel("Reason").fill("The owner is back and ready to go.");
    await dialog.getByRole("button", { name: "Restore clinic" }).click();
    await expect(page.locator("main header").getByText(before)).toBeVisible();
  }
});

test("a rule change shows every problem at once, then the test bench uses it", async ({ page, demo }) => {
  await demo("full");
  const bench = async () => {
    await open(page, "/admin/rules?view=test&region=US-CA");
    await page.getByLabel("Last clinic exam").fill(day(0));
    await page.getByLabel("Day of the visit").fill(day(30));
    await page.getByRole("button", { name: "Run test" }).click();
  };
  await bench();
  await expect(page.getByRole("heading", { name: "Remote care, no prescribing" })).toBeVisible();
  await expect(page.getByText("No medicine can be prescribed by video.")).toBeVisible();

  await open(page, "/admin/rules?region=US-CA");
  await page.getByRole("button", { name: `Set rule ${PRESCRIBE}` }).click();
  await page.getByRole("button", { name: "Save new version" }).click();
  await expect(page.getByText("Choose yes or no.")).toBeVisible();
  await expect(page.getByText("Enter a full link that starts with https://.")).toBeVisible();
  await page.getByLabel("Link to the law").fill("https://half-typed.example");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: `Set rule ${PRESCRIBE}` }).click();
  await expect(page.getByLabel("Link to the law")).toHaveValue("");
  await page.keyboard.press("Escape");

  await saveRule(page, `Set rule ${PRESCRIBE}`, () => page.getByRole("dialog").getByText("Yes", { exact: true }).click());
  await saveRule(page, `Set rule ${DAYS}`, () => page.getByLabel("Answer").fill("14"));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await bench();
  // The list of medicines that need an exam is still missing, so nothing may be prescribed yet.
  await expect(page.getByRole("heading", { name: "Remote care, no prescribing" })).toBeVisible();
  await open(page, "/admin/rules?region=US-CA");
  await saveRule(page, "Set rule Medicines that need a clinic exam", () => page.getByLabel("Controlled drugs").check());
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await bench();
  await expect(page.getByText("Up to 14 days of medicine and 0 refills. Not by video: controlled drugs.")).toBeVisible();
  const result = page.getByRole("status").getByRole("listitem");
  await expect(result.filter({ hasText: "Prescribe medicine, within the limits" })).toBeVisible();
  await expect(result.filter({ hasText: "How long does an exam count?" })).toBeVisible(); // named as a rule that was used
  await page.getByLabel("Controlled drugs").check();
  await page.getByText("Messages only", { exact: true }).click();
  await page.getByRole("button", { name: "Run test" }).click();
  await expect(result.filter({ hasText: "This pet may need a medicine that needs a clinic exam first." })).toBeVisible();
  await expect(result.filter({ hasText: "Prescribe medicine, within the limits" })).toHaveCount(0);
  await page.getByText("No", { exact: true }).first().click();
  await expect(page.getByText("Up to 14 days of medicine")).toHaveCount(0);
});

test("editing today's rule keeps the change that is waiting", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/admin/rules?region=US-FL");
  await saveRule(page, `Change ${DAYS}`, async () => {
    await page.getByLabel("Answer").fill("7");
    await page.getByLabel("Starts on").fill(day(30));
  });
  await expect(page.getByText(/Changes to 7 days on/)).toBeVisible();
  await saveRule(page, `Change ${DAYS}`, () => page.getByLabel("Answer").fill("21"));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("21 days", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Changes to 7 days on/)).toBeVisible();
  await expect(page.getByText("3 versions")).toBeVisible();
});

test("a waiting rule can move to another day, and the old day no longer counts", async ({ page, demo }) => {
  await demo("full");
  const shown = (offset: number) => new Date(`${day(offset)}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
  await open(page, "/admin/rules?region=US-FL");
  await saveRule(page, `Change ${DAYS}`, async () => {
    await page.getByLabel("Answer").fill("7");
    await page.getByLabel("Starts on").fill(day(30));
  });
  await expect(page.getByText(`Changes to 7 days on ${shown(30)}.`)).toBeVisible();
  await saveRule(page, `Change the waiting rule ${DAYS}`, () => page.getByLabel("Starts on").fill(day(60)));
  await expect(page.getByText(`Changes to 7 days on ${shown(60)}.`)).toBeVisible();
  await expect(page.getByText(`Changes to 7 days on ${shown(30)}.`)).toHaveCount(0);
});

test("a place that doesn't exist opens the list, not an empty set of rules", async ({ page, demo }) => {
  await demo("full");
  for (const code of ["UK", "USA"]) {
    await open(page, `/admin/rules?region=${code}`);
    await expect(page.getByRole("heading", { level: 1, name: "Legal rules" })).toBeVisible();
  }
  await open(page, "/admin/rules?region=GB");
  await expect(page.getByText("antimicrobials, antiparasitics, and controlled drugs")).toBeVisible();
});

test("out-of-date rules show the strictest answer and stay on the list", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/admin/rules?region=FR");
  await expect(page.getByText(/The saved answer is No, but it hasn't been checked/)).toBeVisible();
  await saveRule(page, "Change Can prescription medicine be sold online?", () => page.getByLabel("Starts on").fill(day(30)));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await open(page, "/admin/rules");
  await expect(page.getByRole("row", { name: /France/ }).getByText("Out of date")).toBeVisible();
  await open(page, "/admin/rules?region=US");
  await expect(page.getByRole("link", { name: "Test this place" })).toHaveCount(0);
});

test("two people editing the same thing can't overwrite each other", async ({ page, demo, context }) => {
  await demo("full");
  const other = await context.newPage();
  const conflict = page.getByText("Someone else changed this while you were editing.");

  for (const p of [page, other]) await open(p, "/admin/rules?region=US-AZ");
  await saveRule(page, `Change ${DAYS}`, async () => {
    await page.getByLabel("Answer").fill("30");
    await saveRule(other, `Change ${DAYS}`, () => other.getByLabel("Answer").fill("7"));
    await expect(other.getByRole("dialog")).toHaveCount(0);
    // Coming back to this window must not throw away what was typed.
    await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.evaluate(() => dispatchEvent(new Event("focus")))]);
    await expect(page.getByLabel("Answer")).toHaveValue("30");
  });
  await expect(conflict).toBeVisible();

  for (const p of [page, other]) await open(p, "/admin/red-flags?species=cat");
  for (const p of [other, page]) {
    await p.getByLabel("Sign 1", { exact: true }).fill(p === page ? "Mine" : "Theirs");
    await p.getByRole("button", { name: "Save draft" }).click();
    if (p === other) await expect(p.getByText("Draft saved.").last()).toBeVisible();
  }
  await expect(conflict).toBeVisible();
  await expect(page.getByLabel("Sign 1", { exact: true })).toHaveValue("Mine");
});

test("red flags go live only with a vet's name, and the name never outlives a change", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/admin/red-flags?species=dog");
  const publish = page.getByRole("button", { name: "Publish…" });
  const dialog = page.getByRole("dialog");
  await expect(publish).toBeDisabled();
  await page.getByRole("button", { name: "Add a sign" }).click();
  await page.getByLabel("Sign 2", { exact: true }).fill("Swallowed a battery");
  await publish.click();
  await dialog.getByLabel("Vet who signed it").fill("Dr. Ana Ruiz, DVM");
  await dialog.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Remove sign 1" }).click();
  await publish.click();
  await expect(dialog.getByText("1 sign will be removed")).toBeVisible();
  await expect(dialog.getByLabel("Vet who signed it")).toHaveValue("");
  await dialog.getByRole("button", { name: "Publish to owners" }).click();
  await expect(dialog.getByLabel("Vet who signed it")).toHaveAttribute("aria-invalid", "true");
  await dialog.getByLabel("Vet who signed it").fill("Dr. Ana Ruiz, DVM");
  await dialog.getByRole("button", { name: "Publish to owners" }).click();
  const signed = page.getByText(/Version 2, signed by Dr. Ana Ruiz, DVM/);
  await expect(signed).toBeVisible();
  await expect(page.locator("svg textPath").first()).toHaveText(`Signed · ${await signed.locator("time").textContent()}`);
});

test("text an admin chose to leave behind does not come back", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/admin/red-flags");
  const sign = page.getByLabel("Sign 1", { exact: true });
  const before = await sign.inputValue();
  await sign.fill("Half an idea");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("navigation").getByRole("link", { name: "Overview" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  await page.getByRole("navigation").getByRole("link", { name: /^Red flags/ }).click();
  await expect(sign).toHaveValue(before);
});

test("without a live list for every animal, the warning always stays", async ({ page, demo }) => {
  await demo("empty");
  await open(page, "/admin/red-flags");
  const warning = page.getByText("No vet has signed the list for every animal.");
  await expect(warning).toBeVisible();
  await page.getByRole("button", { name: "Discard draft" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Discard draft" }).click();
  await expect(page.getByText("No signs in this list.")).toBeVisible();
  await expect(warning).toBeVisible();
});

test("an email can't be saved with blanks it can't fill, and unsaved text is not lost", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/admin/templates?kind=receipt&language=fr-CA");
  const message = page.getByLabel("Message", { exact: true });
  await page.getByLabel("Subject", { exact: true }).fill("Votre reçu");
  await message.fill("Bonjour {{owner_name}} {{vet_name}} {{pet_name}");
  await page.getByRole("button", { name: "Save email" }).click();
  await expect(page.getByText("{{vet_name}} can't be filled in for this email.")).toBeVisible();
  await expect(page.getByText("The message must include {{link}}.")).toBeVisible();
  await expect(page.getByText("A blank is only half typed. Blanks look like {{pet_name}}.")).toBeVisible();

  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("link", { name: "English (US)" }).click();
  await expect(message).toHaveValue(/^Bonjour/);

  await message.fill("Bonjour {{owner_name}} ");
  await page.getByRole("group", { name: "Add a blank to the message" }).getByRole("button", { name: "Link" }).click();
  await expect(message).toHaveValue("Bonjour {{owner_name}} {{link}}");
  await page.getByRole("button", { name: "Save email" }).click();
  await expect(page.getByText(/^Last saved/)).toBeVisible();
  await page.getByRole("link", { name: "English (US)" }).click();
  await expect(message).toHaveValue(/^Hi/);
});

test("the system page shows late jobs, failed jobs and failed webhooks", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/admin/system");
  await expect(page.getByRole("row", { name: /Reminders and alerts/ }).getByText("Failed")).toBeVisible();
  await expect(page.getByRole("row", { name: /Expire share links/ }).getByText("Late")).toBeVisible();
  for (const name of [/payment_intent\.succeeded/, /meeting\.ended/]) await expect(page.getByRole("row", { name })).toBeVisible();
});

test("on a phone the menu shows where you are", async ({ page, demo }) => {
  await demo("full");
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, "/admin/break-glass");
  await expect(page.getByRole("navigation").getByRole("link", { name: "Break-glass" })).toBeInViewport({ ratio: 1 });
});

test("break-glass opens the clinic you came from, needs a reason, and is logged", async ({ page, demo }) => {
  await demo("full");
  const clinic = page.getByLabel("Clinic", { exact: true });
  const clinicLink = (name: string) => page.getByRole("link", { name, exact: true });
  await open(page, `/admin/clinics/${CLINIC.harbor}`);
  await clinicLink("Use break-glass").click();
  await expect(clinic).toHaveValue(CLINIC.harbor);
  await clinic.selectOption(CLINIC.saguaro); // changed my mind, then left
  await page.getByRole("navigation").getByRole("link", { name: "Clinics" }).click();
  await clinicLink("Harbor Animal Clinic").click();
  await clinicLink("Use break-glass").click();
  await expect(clinic).toHaveValue(CLINIC.harbor);
  await page.getByRole("navigation").getByRole("link", { name: "Clinics" }).click();
  await clinicLink("Mission Hills Vets").click();
  await clinicLink("Use break-glass").click();
  await expect(clinic).toHaveValue(CLINIC.mission);

  await page.getByRole("button", { name: "Open for 60 minutes" }).click();
  await expect(page.getByText("Write at least 10 characters")).toBeVisible();
  await page.getByLabel("Why do you need this?").fill("Wrong pet on a visit note, ticket 204");
  await page.getByRole("button", { name: "Open for 60 minutes" }).click();
  await expect(page.getByText(/Break-glass is open for Mission Hills Vets\. (60:00|59:\d\d) left/)).toBeVisible();

  await page.getByRole("navigation").getByRole("link", { name: "Clinics" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Clinics" })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await fitsScreen(page);
  await open(page, "/admin/break-glass");
  await expect(page.getByRole("row", { name: /ticket 204/ }).getByText("Open now")).toBeVisible();
  await expect(clinic).toHaveCount(0); // one clinic at a time
});

test("access opened in one tab shows its red bar in the others", async ({ page, demo, context }) => {
  await demo("full");
  const other = await context.newPage();
  await open(other, "/admin/clinics");
  await open(page, "/admin/break-glass");
  await page.getByLabel("Clinic", { exact: true }).selectOption(CLINIC.harbor);
  await page.getByLabel("Why do you need this?").fill("Two tabs open, ticket 206");
  await page.getByRole("button", { name: "Open for 60 minutes" }).click();
  const banner = /Break-glass is open for Harbor Animal Clinic\. \d\d:\d\d left/;
  await expect(page.getByText(banner)).toBeVisible();
  await expect(other.getByText(banner)).toHaveCount(0);
  await other.evaluate(() => dispatchEvent(new Event("focus")));
  await expect(other.getByText(banner)).toBeVisible();
});
