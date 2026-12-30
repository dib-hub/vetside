import type { Page } from "@playwright/test";
import { CLINIC, PET, sampleId, VISIT } from "@/lib/sample-ids";
import { expect, open, test } from "./demo";

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const VIDEO = "Can a vet start caring for a pet by video?";
const EXAM = "How long does an exam count?";
const CLOSED = "is not taking bookings right now.";

async function saveRule(page: Page, button: string, fill: () => Promise<void>) {
  await page.getByRole("button", { name: button, exact: true }).click();
  await fill();
  await page.getByLabel("Link to the law").fill("https://law.example.gov/rule");
  await page.getByRole("button", { name: "Save new version" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

async function publish(page: Page) {
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Publish…" }).click();
  await dialog.getByLabel("Vet who signed it").fill("Dr. Ana Ruiz, DVM");
  await dialog.getByRole("button", { name: "Publish to owners" }).click();
  await expect(dialog).toHaveCount(0);
}

async function setStatus(page: Page, button: "Pause clinic" | "Restore clinic") {
  await open(page, `/admin/clinics/${CLINIC.harbor}`);
  await page.getByRole("button", { name: button }).click();
  await page.getByRole("dialog").getByLabel("Reason").fill("The clinic asked us to stop. Ticket 301.");
  await page.getByRole("dialog").getByRole("button", { name: button }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("a red flag published in admin is what owners are asked, and an empty extra list takes it back", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/check?pet=${PET.juniper}`);
  await expect(page.getByText("Ate any part of a lily")).toHaveCount(0); // still a draft
  await open(page, "/admin/red-flags?species=cat");
  await page.getByLabel("Sign 1", { exact: true }).fill("Swallowed a ribbon");
  await publish(page);

  await open(page, `/app/check?pet=${PET.juniper}`);
  await expect(page.getByText("Male cat straining to pee")).toHaveCount(0);
  await page.getByRole("button", { name: "Yes Swallowed a ribbon" }).click();
  await page.getByRole("button", { name: "Tell my clinic" }).click();
  await expect(page.getByRole("button", { name: "We've told Harbor Animal Clinic" })).toBeVisible();

  await open(page, "/admin/red-flags?species=cat");
  for (let left = 3; left; left--) await page.getByRole("button", { name: "Remove sign 1" }).click();
  await publish(page);
  await expect(page.getByText("No extra signs. Owners see only the list for every animal.")).toBeVisible();
  await open(page, `/app/check?pet=${PET.juniper}`);
  await expect(page.getByText("Swallowed a ribbon")).toHaveCount(0);
  await expect(page.getByText("Having a seizure").first()).toBeVisible();
});

test("the list for every animal can't be emptied, and the page says why", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/admin/red-flags");
  const remove = page.getByRole("button", { name: "Remove sign 1" });
  while (await remove.count()) await remove.click();
  await expect(page.getByText("The list for every animal needs at least one sign.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish…" })).toBeDisabled();
});

test("without a signed list the symptom check stays closed, and opens once it is signed", async ({ page, demo }) => {
  await demo("empty");
  await open(page, "/app/pets/new");
  await page.getByLabel("Name", { exact: true }).fill("Otis");
  await page.getByLabel("Kind of animal").selectOption("dog");
  await page.getByRole("button", { name: "Add pet" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Otis" })).toBeVisible();
  await open(page, "/app/check");
  await expect(page.getByRole("heading", { name: "The symptom check is not available yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "(619) 555-0199" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue" })).toHaveCount(0);

  await open(page, "/admin/red-flags");
  await page.getByLabel("Sign 1", { exact: true }).fill("Can't breathe");
  await publish(page);
  await open(page, "/app/check");
  await expect(page.getByRole("button", { name: "Yes Can't breathe" })).toBeVisible();
});

test("a legal rule changed in admin changes what owners can book", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/book?pet=${PET.olive}&mode=video`);
  await expect(page.getByText("Your vet can examine by video.")).toBeVisible();
  await open(page, "/admin/rules?region=US-CA");
  await saveRule(page, `Change ${EXAM}`, async () => {
    await page.getByLabel("Months after a clinic exam").fill("0");
    await page.getByLabel("Months after a video exam").fill("0");
  });
  await open(page, `/app/book?pet=${PET.olive}&mode=video`);
  await expect(page.getByText("A clinic exam is needed first.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose a time" })).toBeDisabled();
});

test("owners can't find, book, pay or move at a paused clinic, until it is restored", async ({ page, demo, context }) => {
  await demo("full");
  // One tab is already past the first step and one holds a time when the pause comes.
  const [late, holding] = [await context.newPage(), await context.newPage()];
  for (const p of [late, holding]) {
    await open(p, `/app/book?pet=${PET.olive}&mode=in_person`);
    await p.getByRole("button", { name: "Choose a time" }).click();
    await p.locator('label:has(input[name="time"])')[p === late ? "first" : "last"]().click();
    await p.getByRole("button", { name: "Continue" }).click();
    await p.getByLabel("Reason for the visit").fill("Itchy ears");
    await p.getByRole("checkbox").check();
  }
  await holding.getByRole("button", { name: "Continue to payment" }).click();
  await expect(holding.getByText(/We're holding this time/)).toBeVisible();

  await setStatus(page, "Pause clinic");
  await expect(page.getByText("Why it's paused: The clinic asked us to stop. Ticket 301.")).toBeVisible();
  await late.getByRole("button", { name: "Continue to payment" }).click();
  await expect(late.getByText("nothing was booked or charged")).toBeVisible();
  await holding.getByRole("button", { name: "Pay $85.00" }).click();
  await expect(holding.getByText("nothing was booked or charged")).toBeVisible();

  await open(page, `/app/book?pet=${PET.olive}&mode=video`);
  await expect(page.getByText(`Harbor Animal Clinic ${CLOSED}`)).toBeVisible();
  await expect(page.getByRole("link", { name: "(619) 555-0100" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose a time" })).toBeDisabled();
  await page.getByText("Saguaro Pet Hospital").click();
  await expect(page.getByText(CLOSED)).toHaveCount(0);

  // A visit booked before stays. It can be cancelled, but not moved.
  await open(page, `/app/visits/${VISIT.nextWeek}`);
  await expect(page.getByText("to check that this visit will go ahead")).toBeVisible();
  await expect(page.getByRole("button", { name: "Change the time" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Cancel visit" })).toBeVisible();

  await open(page, `/app/check?pet=${PET.olive}`);
  for (const no of await page.getByRole("button", { name: /^No / }).all()) await no.click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Main problem").selectOption("other");
  for (const [group, answer] of [["Since when?", "Today"], ["Eating and drinking", "Normal"], ["Energy", "Normal"], ["Vomiting or diarrhea in the last 24 hours", "None"]] as const)
    await page.getByRole("radiogroup", { name: group }).getByText(answer, { exact: true }).click();
  await page.getByRole("button", { name: "See my options" }).click();
  await expect(page.getByRole("button", { name: "Message the clinic" })).toBeVisible();
  await expect(page.getByText(CLOSED)).toBeVisible();
  await expect(page.getByRole("link", { name: /^Book a (video|clinic) visit$/ })).toHaveCount(0);

  await open(page, "/app/settings");
  await page.getByText("Link another clinic").click();
  await page.getByLabel("Find your clinic").fill("harbor");
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await expect(page.getByText("No clinic found.")).toBeVisible();

  await setStatus(page, "Restore clinic");
  await expect(page.getByText("Why it's paused")).toHaveCount(0);
  await open(page, `/app/book?pet=${PET.olive}&mode=video`);
  await expect(page.getByRole("button", { name: "Choose a time" })).toBeEnabled();
});

test("a paused clinic says why, also in the sample", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/admin/clinics/${sampleId(16)}`);
  await expect(page.getByText(/^Why it's paused: Stripe closed the account/)).toBeVisible();
});

test("a waiting rule can be withdrawn, and the place follows its country again", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/admin/rules?region=US-AL");
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: VIDEO }) });
  await saveRule(page, `Set rule ${VIDEO}`, async () => {
    await page.getByRole("dialog").getByText("Yes", { exact: true }).click();
    await page.getByLabel("Starts on").fill(day(60));
  });
  await expect(row.getByText(/^Changes to Yes on/)).toBeVisible();
  await page.getByRole("button", { name: `Withdraw this change ${VIDEO}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Withdraw this change" }).click();
  await expect(row.getByText(/^Changes to Yes on/)).toHaveCount(0);
  await expect(row.getByText("This place has no rule of its own")).toBeVisible();
  await row.getByText("2 versions").click();
  await expect(row.getByText(/^Version 2: Withdrawn\./)).toBeVisible();
  await expect(row.getByText("Replaced by a newer version.")).toHaveCount(1);
});

test("a rule that has ended can still be read, with its end and its source", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/admin/rules?region=US-AL");
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Can medicine be prescribed by video?" }) });
  await expect(row.getByText("No rule is in force")).toBeVisible();
  await saveRule(page, "Set rule Can medicine be prescribed by video?", async () => {
    await page.getByRole("dialog").getByText("Yes", { exact: true }).click();
    await page.getByLabel("Starts on").fill("2020-01-01");
    await page.getByLabel("Stops on").fill("2021-01-01");
  });
  await expect(row.getByText("The last rule ended on Jan 1, 2021, so the strictest answer is used.")).toBeVisible();
  await row.getByText("1 version", { exact: true }).click();
  await expect(row.getByText(/^Version 1: Yes, from Jan 1, 2020 until Jan 1, 2021, checked/)).toBeVisible();
  await expect(row.getByRole("link", { name: "Source for version 1" })).toHaveAttribute("href", "https://law.example.gov/rule");
});

test("the clinic invite owners see is the email in the templates", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/admin/templates?kind=clinic_invite");
  await page.getByLabel("Message", { exact: true }).fill("Dear {{clinic_name}}, please join {{owner_name}}: {{link}}");
  await page.getByRole("button", { name: "Save email" }).click();
  await expect(page.getByText(/^Last saved/)).toBeVisible();
  await open(page, "/app/settings");
  await page.getByText("Link another clinic").click();
  await page.getByRole("button", { name: "My clinic is not here" }).click();
  await page.getByLabel("Clinic name").fill("Oak Vets");
  await expect(page.getByText("Dear Oak Vets, please join Maya Torres: (link to join)")).toBeVisible();
});

test("an emergency shows every linked clinic's emergency vet while the pet has no clinic yet", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/pets/new");
  await page.getByLabel("Name", { exact: true }).fill("Otis");
  await page.getByLabel("Kind of animal").selectOption("dog");
  await page.getByRole("button", { name: "Add pet" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Otis" })).toBeVisible();
  await open(page, `/app/check?pet=${page.url().split("/").at(-1)}`);
  await page.getByRole("button", { name: /^Yes/ }).first().click();
  await expect(page.getByRole("link", { name: "(619) 555-0199" })).toBeVisible();
  await expect(page.getByRole("link", { name: "(602) 555-0188" })).toBeVisible();
});
