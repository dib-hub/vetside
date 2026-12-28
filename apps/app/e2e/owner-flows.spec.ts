import { ESTIMATE, PET, THREAD, VISIT } from "@/lib/sample-ids";
import { expect, fitsScreen, open, test } from "./demo";

const pdf = (name: string) => ({ name, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7 test") });

test("onboarding saves each step and ends on Home", async ({ page, demo }) => {
  await demo("new");
  await page.goto("/app");
  await expect(page).toHaveURL("/app/onboarding");

  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Please fill this in.").first()).toBeVisible();
  await page.getByLabel("Your name").fill("Lee Park");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("State or province")).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("State or province").selectOption("US-CA");
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByLabel("Household name").fill("Park home");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Tell us about your first pet" })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Step 3 of 5")).toBeVisible();

  await page.getByLabel("Name", { exact: true }).fill("Moss");
  await page.getByLabel("Kind of animal").selectOption("rabbit");
  await page.getByText("Estimate the age").click();
  await page.getByLabel("Years").fill("2");
  await page.getByLabel("Weight", { exact: true }).fill("4.5");
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByLabel("Find your clinic").fill("harbor");
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await page.getByRole("button", { name: "Link Harbor Animal Clinic" }).click();

  await expect(page.getByRole("button", { name: "Finish" })).toBeDisabled();
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page).toHaveURL("/app");
  await expect(page.getByText("Moss").first()).toBeVisible();
});

test("upload, review, edit and confirm a record", async ({ page, demo }) => {
  await demo("empty");
  await open(page, "/app/pets/new");
  await page.getByLabel("Name", { exact: true }).fill("Otis");
  await page.getByLabel("Kind of animal").selectOption("dog");
  await page.getByRole("button", { name: "Add pet" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Otis" })).toBeVisible();
  await open(page, `${page.url()}/records/new`);

  await page.locator('input[type="file"][multiple]').setInputFiles([
    pdf("card.pdf"), pdf("blurry.pdf"), { name: "fake.pdf", mimeType: "application/pdf", buffer: Buffer.from("<html>") },
  ]);
  await expect(page.getByText("fake.pdf isn't a PDF")).toBeVisible();
  await expect(page.getByText("Reading").first()).toBeVisible();
  await expect(page.getByText("Needs review")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("We couldn't read this file")).toBeVisible();
  await expect(page.getByText("This was hard to read. Please check it.")).toHaveCount(1);

  await page.getByRole("button", { name: "Edit Carprofen" }).click();
  await page.getByLabel("Dose").fill("50 mg");
  await page.getByRole("button", { name: "Keep changes" }).click();
  await page.getByLabel("Leptospirosis").check();
  await page.getByLabel("Carprofen").check();
  await page.getByRole("button", { name: "Confirm 2 selected" }).click();
  await expect(page.getByLabel("Leptospirosis")).toHaveCount(0);

  await page.getByRole("button", { name: "Discard all" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Discard", exact: true }).click();
  await expect(page.getByText("Needs review")).toHaveCount(0);

  await page.getByRole("button", { name: "Enter by hand" }).click();
  await page.getByLabel("Date").fill("2026-01-10");
  await page.getByLabel("Name", { exact: true }).fill("Rabies");
  await page.getByRole("button", { name: "Save to record" }).click();
  await expect(page.getByText("1 item saved.")).toBeVisible();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(""); // ready for the next one
  await expect(page.getByLabel("Type")).toBeFocused();
  await page.getByRole("button", { name: "Done with this file" }).click();
  await expect(page.getByText("Waiting for you")).toHaveCount(0);

  await page.goto(page.url().replace("/records/new", "?tab=timeline"));
  await expect(page.getByText("50 mg, Twice a day")).toBeVisible();
  await expect(page.getByRole("paragraph").filter({ hasText: "Rabies" })).toBeVisible();
  await expect(page.getByText("Creatinine")).toHaveCount(0);
});

test("a red flag stops the check and shows the emergency vet", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/check?pet=${PET.olive}`);
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  await page.getByRole("button", { name: /^Yes Swollen, hard belly/ }).click();
  await expect(page.getByRole("heading", { name: "This can't wait" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Call/ })).toHaveAttribute("href", "tel:+16195550199");
  await expect(page.getByRole("link", { name: "Get directions" })).toHaveAttribute("href", /destination=Bayside/);
  await expect(page.getByLabel("Main problem")).toHaveCount(0);
  await page.getByRole("button", { name: "Tell my clinic" }).click();
  await expect(page.getByRole("button", { name: "We've told Harbor Animal Clinic" })).toBeVisible();
});

test("a check with no red flags leads to a paid booking", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/check?pet=${PET.olive}`);
  for (const no of await page.getByRole("button", { name: /^No / }).all()) await no.click();
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByRole("button", { name: "See my options" }).click();
  await expect(page.getByText("5 questions still need an answer.")).toBeVisible();
  await expect(page.getByLabel("Main problem")).toBeFocused();
  await page.getByLabel("Main problem").selectOption("limping");
  await page.getByText("A few days").click();
  await page.getByRole("radiogroup", { name: "Eating and drinking" }).getByText("Normal").click();
  await page.getByRole("radiogroup", { name: /Vomiting or diarrhea/ }).getByText("None", { exact: true }).click();
  await page.getByRole("button", { name: "See my options" }).click();
  const energy = page.getByRole("radiogroup", { name: "Energy" });
  await expect(energy.getByText("Please fill this in.")).toBeVisible();
  await expect(energy.getByRole("radio").first()).toBeFocused();
  await energy.getByText("Quieter than usual").click();
  await page.getByRole("button", { name: "See my options" }).click();
  await page.getByRole("link", { name: "Book a video visit" }).click();

  await expect(page.getByRole("radio", { name: /Video visit/ })).toBeChecked();
  await page.getByRole("button", { name: "Choose a time" }).click();
  await page.locator('label:has(input[name="time"])').first().click();
  await fitsScreen(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await fitsScreen(page);
  await expect(page.getByLabel("Reason for the visit")).toHaveValue("Limping or moving badly. A few days");
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByText("Please tick the box to continue.")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue to payment" }).click();

  await expect(page.getByText(/We're holding this time for (10:00|9:\d\d)/)).toBeVisible();
  await page.getByRole("button", { name: "Sample: show a declined card" }).click();
  await expect(page.getByText(/Your card was declined/)).toBeVisible();
  await page.getByRole("button", { name: "Pay $65.00" }).click();
  await expect(page.getByText("You're booked")).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Add to calendar" }).click()]);
  expect(download.suggestedFilename()).toBe("visit.ics");

  await page.getByRole("link", { name: "See visit" }).click();
  await expect(page.getByText("Booked").first()).toBeVisible();
  await expect(page.getByText("Questions for the vet answered, done")).toBeVisible();
});

test("answering for a visit that is already booked returns to that visit", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/visits/${VISIT.nextWeek}`);
  await page.getByRole("link", { name: "Answer" }).click();
  await expect(page.getByRole("heading", { name: "Is any of this happening to Juniper?" })).toBeVisible();
  for (const no of await page.getByRole("button", { name: /^No / }).all()) await no.click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Main problem").selectOption("other");
  for (const [group, answer] of [["Since when?", "Today"], ["Eating and drinking", "Normal"], ["Energy", "Normal"], ["Vomiting or diarrhea in the last 24 hours", "None"]] as const)
    await page.getByRole("radiogroup", { name: group }).getByText(answer, { exact: true }).click();
  await page.getByRole("button", { name: "Send answers" }).click();
  await expect(page).toHaveURL(`/app/visits/${VISIT.nextWeek}`);
  await expect(page.getByText("Questions for the vet answered, done")).toBeVisible();
});

test("with any vet, a time that belongs to the second vet can be booked", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/book?pet=${PET.olive}&mode=in_person`);
  await page.getByRole("button", { name: "Choose a time" }).click();
  await page.locator('label:has(input[name="day"])').nth(1).click();
  await page.locator('label:has(input[name="time"])', { hasText: /^10:30 AM$/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Dr. Tomás Reyes, Harbor Animal Clinic")).toBeVisible();
  await page.getByLabel("Reason for the visit").fill("Itchy ears");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByText(/We're holding this time/)).toBeVisible();
});

test("a weight typed in pounds stays the same weight, and other edits add none", async ({ page, demo }) => {
  await demo("full");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  await open(page, `/app/pets/${PET.olive}`);
  await page.getByRole("button", { name: "Edit details" }).click();
  await page.getByLabel("Microchip number").fill("985112003456000");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("985112003456000")).toBeVisible();
  await expect(page.getByRole("img", { name: /^Weight over 5 measurements/ })).toBeVisible();

  await open(page, `/app/pets/${PET.olive}/records/new`);
  await page.getByRole("button", { name: "Enter by hand" }).click();
  await page.getByLabel("Type").selectOption("weight");
  await page.getByLabel("Date").fill(today);
  await page.getByLabel("Name", { exact: true }).fill("Home scale");
  await page.getByLabel("Result").fill("60");
  await page.getByRole("button", { name: "Save to record" }).click();
  await expect(page.getByLabel("Unit")).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Unit").selectOption("lb");
  await page.getByRole("button", { name: "Save to record" }).click();
  await expect(page.getByText("1 item saved.")).toBeVisible();
  await open(page, `/app/pets/${PET.olive}`);
  await expect(page.getByRole("img", { name: "Weight over 6 measurements, from 53.1 lb to 60 lb" })).toBeVisible();
});

test("video is refused when the law needs a clinic exam", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/book?pet=${PET.juniper}&mode=video`);
  await expect(page.getByText("A clinic exam is needed first.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose a time" })).toBeDisabled();
  await page.getByRole("button", { name: "Choose a clinic visit" }).click();
  await expect(page.getByRole("button", { name: "Choose a time" })).toBeEnabled();
});

test("a clinic in another time zone shows both times", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/visits/${VISIT.unpaid}`);
  await expect(page.getByText(/MST at the clinic/)).toBeVisible();
  await page.getByRole("button", { name: "Save card and book" }).click();
  await expect(page.getByText("Booked").first()).toBeVisible();
});

test("join, move, cancel and rate visits", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/visits/${VISIT.today}`);
  await expect(page.getByText("Changes close 24 hours before the visit.")).toBeVisible();
  await page.getByRole("link", { name: "Join video visit" }).click();
  await page.getByRole("button", { name: "Join now" }).click();
  await expect(page.getByText("Your vet will let you in")).toBeVisible();

  await open(page, `/app/visits/${VISIT.nextWeek}`);
  const before = await page.locator("main time").first().innerText();
  await page.getByRole("button", { name: "Change the time" }).click();
  const lastTime = page.locator('label:has(input[name="time"])').last();
  await expect(lastTime).toBeInViewport({ ratio: 1 });
  await lastTime.click();
  await page.getByRole("button", { name: "Move the visit" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("main time").first()).not.toHaveText(before);

  await open(page, `/app/visits/${VISIT.completed}`);
  await expect(page.getByText("Olive is in good shape")).toBeVisible();
  await page.getByText("5 stars").click({ force: true });
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("Thank you. You gave 5 stars.")).toBeVisible();
});

test("cancelling a visit refunds it", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/visits/${VISIT.nextWeek}`);
  await page.getByRole("button", { name: "Cancel visit" }).click();
  await page.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByText("Canceled")).toBeVisible();
  await open(page, "/app/payments");
  await expect(page.getByText("Refunded")).toHaveCount(2); // the sample already has one
});

test("accepting an estimate pays the deposit", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/estimates/${ESTIMATE}`);
  await page.getByRole("button", { name: /Accept/ }).click();
  await page.getByRole("button", { name: /\$160\.00/ }).click();
  await expect(page.getByText("Accepted", { exact: true })).toBeVisible();
  await open(page, "/app/payments");
  await expect(page.getByRole("listitem").filter({ hasText: "Deposit" }).getByText("$160.00")).toBeVisible();
});

test("sharing records can be given, taken back and given again", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/settings");
  await expect(page.getByText("San Diego. They can see your pets' records.")).toBeVisible();
  await page.getByRole("button", { name: "Share records Saguaro Pet Hospital" }).click();
  await expect(page.getByText("Phoenix. They can see your pets' records.")).toBeVisible();
  await page.getByRole("button", { name: "Take back" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Take back" }).click();
  await page.getByRole("button", { name: "Share records Harbor Animal Clinic" }).click();
  await expect(page.getByText("San Diego. They can see your pets' records.")).toBeVisible();

  // Unlinking ends sharing, and the pets move to the clinic that is still linked.
  await page.getByRole("button", { name: "Unlink Harbor Animal Clinic" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Unlink" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Share records with your clinic: Harbor Animal Clinic")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Take back" })).toHaveCount(1);
  await page.getByText("Link another clinic").click();
  await page.getByLabel("Find your clinic").fill("harbor-21");
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await page.getByRole("button", { name: "Link Harbor Animal Clinic" }).click();
  await expect(page.getByRole("button", { name: "Share records Harbor Animal Clinic" })).toBeVisible();
  await open(page, `/app/pets/${PET.olive}`);
  await expect(page.getByText("Valley Pet ER")).toBeVisible();
});

test("a photo that can't be opened is named and left out", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/messages?thread=${THREAD.today}`);
  const bad = (name: string, mimeType: string) => ({ name, mimeType, buffer: Buffer.from("not a picture") });
  await page.getByLabel("Add photos").setInputFiles([bad("broken.jpg", "image/jpeg"), bad("walk.mov", "video/quicktime")]);
  await expect(page.getByText("We couldn't open broken.jpg.")).toBeVisible();
  await expect(page.getByText("We couldn't open walk.mov.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove broken.jpg" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
});

test("a long photo name does not push the page sideways", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/pets/new");
  const name = "Screenshot_20261224_214905_Chrome.jpg";
  await page.getByLabel("Photo").setInputFiles({ name, mimeType: "image/jpeg", buffer: Buffer.from("not a picture") });
  await expect(page.getByText(`We couldn't open ${name}.`)).toBeVisible();
  await fitsScreen(page);
});

test("the keyboard always shows where it is", async ({ page, demo }) => {
  await demo("full");
  const ring = (name: string) => page.getByRole("link", { name }).first().evaluate((el) => { el.focus(); return getComputedStyle(el).outlineStyle; });
  await open(page, "/app");
  await page.keyboard.press("Tab");
  expect(await ring("Check a symptom")).toBe("solid");
  expect(await ring("Join video visit")).toBe("solid");
});

test("an address that doesn't exist shows our own page", async ({ page, demo }) => {
  await demo("full");
  for (const path of [`/app/visits/${VISIT.completed}/room`, "/admin/nope", "/app/nope"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  }
  await page.getByRole("link", { name: "Go to the start page" }).click();
  await expect(page.getByRole("link", { name: "Open the owner app" })).toHaveAttribute("href", "/app");
  await page.goto(`/app/visits/${PET.olive}`);
  await expect(page.getByRole("heading", { name: "We can't find that page" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to Home" })).toBeVisible();
});

test("decline an estimate with a reason, then talk to the clinic", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/estimates/${ESTIMATE}`);
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("button", { name: "Send answer" })).toBeDisabled();
  await page.getByText("Cost", { exact: true }).click();
  await page.getByRole("button", { name: "Send answer" }).click();
  await expect(page.getByText("Declined")).toBeVisible();

  await page.getByRole("button", { name: "Talk to the clinic" }).click();
  await page.getByLabel("Your message").fill("Can we split the cost?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("listitem").getByText("Can we split the cost?")).toBeVisible();
  await expect(page.getByLabel("Your message")).toHaveValue("");
});

test("a dropped connection keeps what was typed", async ({ page, demo, context }) => {
  await demo("full");
  await open(page, `/app/messages?thread=${THREAD.today}`);
  await page.getByLabel("Your message").fill("Keep me");
  await page.route("**/app/messages**", (route) => (route.request().method() === "POST" ? route.fulfill({ status: 204 }) : route.continue()));
  await context.setOffline(false);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("We couldn't reach the server.")).toBeVisible();
  await expect(page.getByLabel("Your message")).toHaveValue("Keep me");
});

test("the menu bar sits at the bottom of a phone and at the top of a computer", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app");
  const nav = page.getByRole("navigation", { name: "Main" });
  let box = await nav.boundingBox();
  expect(box && box.y + box.height).toBe(812);
  await expect(page.getByRole("link", { name: "Vetside" })).toBeInViewport();
  await page.getByRole("link", { name: /^Notifications/ }).click();
  await expect(page).toHaveURL("/app/notifications");
  await page.setViewportSize({ width: 1280, height: 800 });
  box = await nav.boundingBox();
  expect(box && box.y + box.height).toBeLessThan(100);
});

test("a wide screen is filled, and a phone keeps one column", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app");
  const left = async (name: string) => (await page.getByRole("heading", { name }).boundingBox())?.x ?? -1;
  expect(await left("Reminders")).toBe(await left("Your pets"));
  await page.setViewportSize({ width: 1728, height: 1000 });
  expect(await left("Your pets")).toBeGreaterThan(await left("Reminders"));
  const main = await page.getByRole("main").boundingBox();
  expect(main?.width).toBe(1728);
  // On a wide screen the list of conversations stays beside the open one.
  await open(page, `/app/messages?thread=${THREAD.today}`);
  await expect(page.getByRole("link", { name: /Kidney diet/ })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole("link", { name: /Kidney diet/ })).toBeHidden();
});

test("the week shows today's visit, what is unpaid, and unfolds an empty day", async ({ page, demo }) => {
  await demo("full");
  await page.setViewportSize({ width: 1728, height: 1000 });
  await open(page, "/app");
  await expect(page.getByText(/^In \d+ minutes$/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Join video visit" })).toBeVisible();
  // This clinic charges after the visit, so it only needs a card.
  await expect(page.getByRole("link", { name: "Save card" })).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Pay now" })).toHaveCount(0);
  const empty = page.getByRole("button", { name: /Nothing booked/ });
  await expect(empty).toHaveCount(4);
  await empty.first().click();
  await expect(empty.first()).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("link", { name: "Book a visit" }).click();
  await expect(page).toHaveURL("/app/book");
});

test("a charge that failed after a visit can be paid", async ({ page, demo }) => {
  await demo("owes");
  await open(page, "/app/payments");
  await page.getByRole("link", { name: "Pay now" }).last().click();
  await expect(page.getByRole("heading", { name: "Payment due" })).toBeVisible();
  await page.getByRole("button", { name: "Pay $40.00" }).click();
  await expect(page.getByRole("heading", { name: "Payment due" })).toHaveCount(0);
  await open(page, "/app/notifications");
  await expect(page.getByRole("link", { name: /Advice by video didn't go through/ })).toBeVisible();
});

test("a visit has its own conversation, and a confirmed record opens its file", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/visits/${VISIT.today}`);
  await page.getByRole("button", { name: "Message the clinic" }).click();
  await expect(page.getByText("Yes please. Ten seconds from the side is perfect.").last()).toBeVisible();
  await expect(page.getByRole("link", { name: "See visit" })).toHaveAttribute("href", `/app/visits/${VISIT.today}`);
  await open(page, `/app/pets/${PET.olive}?tab=timeline`);
  const source = await page.getByRole("link", { name: "See source Bordetella" }).getAttribute("href");
  expect(source).toMatch(/#page=1$/);
  expect((await page.request.get(source ?? "")).headers()["content-type"]).toContain("application/pdf");
});

test("the offline banner comes and goes", async ({ page, demo, context }) => {
  await demo("full");
  await open(page, "/app/more");
  await context.setOffline(true);
  await expect(page.getByText("You're offline.")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("You're offline.")).toHaveCount(0);
});

test("share, revoke, invite, snooze and notifications", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/share?pet=${PET.olive}&scope=care_card`);
  await expect(page.getByRole("radio", { name: /^Care card/ })).toBeChecked();
  await page.getByRole("button", { name: "Create link" }).click();
  await expect(page.getByRole("img", { name: "QR code for the link" })).toBeVisible();
  await expect(page.getByLabel("Link", { exact: true })).toHaveValue(/\/share\/[\w-]{43}$/);
  await page.getByRole("button", { name: "Turn off" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Turn off" }).click();
  await expect(page.getByText("Turned off")).toBeVisible();

  await open(page, "/app/household");
  await page.getByLabel("Their email").fill("jo@example.com");
  await page.getByRole("radio", { name: /^Sitter/ }).check({ force: true });
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByText("Choose today or a later day.")).toBeVisible();
  // Today counts until midnight where the owner lives, and shows as today.
  const zone = { timeZone: "America/Los_Angeles" };
  await page.getByLabel("Last day of access").fill(new Date().toLocaleDateString("en-CA", zone));
  await page.getByRole("button", { name: "Send invite" }).click();
  await expect(page.getByRole("button", { name: "Cancel invite jo@example.com" })).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: "jo@example.com" });
  await expect(row).toContainText(`until ${new Date().toLocaleDateString("en-US", { ...zone, day: "numeric", month: "short", year: "numeric" })}`);
  await expect(row.getByText("Expired")).toHaveCount(0);

  await open(page, "/app/reminders");
  await page.getByRole("button", { name: "Snooze 7 days Bordetella booster" }).click();
  await expect(page.getByText(/Snoozed until/)).toBeVisible();

  await open(page, "/app/notifications");
  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect(page.getByRole("button", { name: "Mark all read" })).toHaveCount(0);
});

test("settings save, and a new email needs confirming", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/settings");
  await page.getByLabel("Phone", { exact: true }).fill("12");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Enter a full phone number")).toBeVisible();
  await page.getByLabel("Phone", { exact: true }).fill("(619) 555-0166");
  await page.getByLabel("Email", { exact: true }).fill("new@example.com");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Open the link we sent to your new email")).toBeVisible();

  await page.getByLabel("Payments by Email").uncheck();
  await page.getByRole("switch", { name: "Authenticator app" }).click();
  await expect(page.getByRole("img", { name: "QR code for your authenticator app" })).toBeVisible();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("switch", { name: "Authenticator app" })).toBeChecked();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download my data" }).click()]);
  expect(file.suggestedFilename()).toBe("my-data.json");
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete account" }).click();
  await expect(page.getByText("will be erased on")).toBeVisible();
  await page.getByRole("button", { name: "Keep my account" }).click();
  await expect(page.getByRole("link", { name: "More" })).toBeVisible();
  await open(page, "/app/settings");
  await expect(page.getByLabel("Payments by Email")).not.toBeChecked();
  await expect(page.getByLabel("Phone", { exact: true })).toHaveValue("(619) 555-0166");
});

test("passed away stops reminders and keeps the record", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/pets/${PET.juniper}`);
  await page.getByRole("button", { name: "Juniper has passed away" }).click();
  await page.getByRole("button", { name: "Stop reminders" }).click();
  await expect(page.getByText("In memory of Juniper")).toBeVisible();
  await open(page, "/app/reminders");
  await expect(page.getByText("Kidney blood test")).toHaveCount(0);
});

test("a sitter sees care cards and nothing else", async ({ page, demo }) => {
  await demo("sitter");
  await open(page, "/app");
  await expect(page.getByText("One cup of dry food at 7 AM")).toBeVisible();
  await expect(page.getByRole("link", { name: "Visits" })).toHaveCount(0);
  for (const path of [`/app/pets/${PET.olive}`, "/app/payments", "/app/settings", `/app/pets/${PET.olive}/records/new`]) {
    await page.goto(path);
    await expect(page).toHaveURL("/app");
  }
});

test("a finished booking does not greet the next one", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/visits/${VISIT.completed}`);
  await page.getByRole("link", { name: "Book a visit" }).click();
  await page.getByRole("radio", { name: /Clinic exam/ }).check({ force: true });
  await page.getByRole("button", { name: "Choose a time" }).click();
  await expect(page.getByRole("heading", { name: "Pick a time" })).toBeVisible();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Visits" }).click();
  await page.getByRole("link", { name: "Book a visit" }).click();
  await expect(page.getByRole("heading", { name: "Book a visit" })).toBeVisible();
});
