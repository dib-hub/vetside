import type { Page } from "@playwright/test";
import { CLINIC, PET, VISIT } from "@/lib/sample-ids";
import { expect, fitsScreen, open, test } from "./demo";

const photo = { name: "new.jpg", mimeType: "image/jpeg", buffer: Buffer.from("/9j/4AAQSkZJRgABAQAASABIAAD/wAARCAAwAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9sAQwAPDw8PDw8aDw8aJBoaGiQxJCQkJDE+MTExMTE+Sz4+Pj4+PktLS0tLS0tLWlpaWlpaaWlpaWl2dnZ2dnZ2dnZ2/9sAQwESExMeHB40HBw0e1RFVHt7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7/90ABAAE/9oADAMBAAIRAxEAPwDp80ZqLNGayLJc0ZqLNGaAJc0ZqLNGaAJc0ZqLNGaAP//Q3s0ZqPNGayLJM0ZqPNGaAJM0ZqPNGaAJM0ZqPNGaAP/R1s0ZqLNGayLJc0ZqLNGaAJc0ZqLNGaAJc0ZqLNGaAP/Z", "base64") };

const noRedFlags = async (page: Page) => {
  await expect(page.getByRole("heading", { name: /^Is any of this happening/ })).toBeVisible();
  for (const no of await page.getByRole("button", { name: /^No / }).all()) await no.click();
  await page.getByRole("button", { name: "Continue" }).click();
};
const answerAll = async (page: Page, details: string) => {
  await page.getByLabel("Main problem").selectOption("limping");
  await page.getByLabel("What have you noticed?").fill(details);
  for (const [group, answer] of [["Since when?", "Today"], ["Eating and drinking", "Less than usual"], ["Energy", "Normal"], ["Vomiting or diarrhea in the last 24 hours", "1 or 2 times"]] as const)
    await page.getByRole("radiogroup", { name: group }).getByText(answer, { exact: true }).click();
};
/** From the first booking step to the payment step, on the last day offered so it can still be cancelled. */
const holdTime = async (page: Page) => {
  await page.getByRole("button", { name: "Choose a time" }).click();
  await page.locator('label:has(input[name="day"])').last().click();
  await page.locator('label:has(input[name="time"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByText(/We're holding this time/)).toBeVisible();
};
const passAway = async (page: Page, id: string, name: string) => {
  await open(page, `/app/pets/${id}`);
  await page.getByRole("button", { name: `${name} has passed away` }).click();
  await page.getByRole("button", { name: "Stop reminders" }).click();
  await expect(page.getByText(`In memory of ${name}`)).toBeVisible();
};

test("answers for a visit can be read and changed", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/visits/${VISIT.today}`);
  await expect(page.getByText("Quieter than usual")).toBeVisible();
  await expect(page.getByText("olive-walking.mov")).toBeVisible();
  await expect(page.getByText("2 photos or videos added")).toBeVisible();
  await page.getByRole("link", { name: "Change answers" }).click();
  await noRedFlags(page);
  await expect(page.getByLabel("Main problem")).toHaveValue("limping");
  await expect(page.getByLabel("What have you noticed?")).toHaveValue(/She limps on the back left leg/);
  await page.getByLabel("What have you noticed?").fill("Much better today.");
  await page.getByRole("button", { name: "Photos or a short video" }).setInputFiles(photo);
  await expect(page.getByRole("button", { name: "Remove new.jpg" })).toBeVisible();
  await page.getByRole("button", { name: "Remove olive-walking.mov" }).click();
  await page.getByRole("button", { name: "Send answers" }).click();
  await expect(page).toHaveURL(`/app/visits/${VISIT.today}`);
  await expect(page.getByRole("main").getByText("Much better today.")).toBeVisible();
  await expect(page.getByRole("main").getByText("new.jpg")).toBeVisible();
  await expect(page.getByRole("main").getByText("olive-walking.mov")).toHaveCount(0);
  await fitsScreen(page);

  // A finished visit keeps its answers, but they are closed.
  await open(page, `/app/visits/${VISIT.completed}`);
  await expect(page.getByText("Bad breath, and she chews on one side.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Change answers" })).toHaveCount(0);
});

test("the clinic asks for more, and the owner adds it", async ({ page, demo }) => {
  await demo("owes");
  await open(page, "/app/notifications");
  await page.getByRole("link", { name: /Harbor Animal Clinic needs to know more/ }).click();
  await expect(page.getByText(/How many times a day does she drink/)).toBeVisible();
  await page.getByRole("link", { name: "Add to your answers" }).click();
  await noRedFlags(page);
  await expect(page.getByText(/^Your clinic asks: How many times a day/)).toBeVisible();
  await page.getByLabel("What have you noticed?").fill("Drinks about ten times a day.");
  await page.getByRole("button", { name: "Send answers" }).click();
  await expect(page.getByText("Questions for the vet answered, done")).toBeVisible();
  await expect(page.getByRole("main").getByText("Drinks about ten times a day.")).toBeVisible();
  await expect(page.getByRole("main").getByText(/How many times a day/)).toHaveCount(0);
});

test("a message after a check starts with the answers", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/check?pet=${PET.olive}`);
  await noRedFlags(page);
  await answerAll(page, "Left back leg.");
  await page.getByRole("button", { name: "Photos or a short video" }).setInputFiles(photo);
  await expect(page.getByRole("button", { name: "Remove new.jpg" })).toBeVisible();
  await page.getByRole("button", { name: "See my options" }).click();
  await page.getByRole("button", { name: "Message the clinic" }).click();
  await expect(page).toHaveURL(/thread=/);
  const sent = page.getByRole("listitem").filter({ hasText: "Main problem: Limping or moving badly" }).last();
  await expect(sent).toContainText("Left back leg.");
  await expect(sent).toContainText("Eating and drinking: Less than usual");
  await expect(sent.getByRole("img", { name: "Photo 1" })).toBeVisible();
});

test("a wrong pet or a mistaken Yes can be left", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/check");
  await page.getByRole("button", { name: "Olive" }).click();
  await page.getByRole("button", { name: "Change pet" }).click();
  await page.getByRole("button", { name: "Juniper" }).click();
  await expect(page.getByRole("heading", { name: "Is any of this happening to Juniper?" })).toBeVisible();
  await page.getByRole("button", { name: /^Yes / }).first().click();
  await page.getByRole("button", { name: "Tell my clinic" }).click();
  await expect(page.getByRole("link", { name: "See the message" })).toHaveAttribute("href", /\/app\/messages\?thread=/);
  const check = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /Check/ });
  await check.click();
  await expect(page.getByRole("heading", { name: "Who isn't feeling well?" })).toBeVisible();
  await page.getByRole("button", { name: "Olive" }).click();
  await page.getByRole("button", { name: /^Yes / }).first().click();
  await check.click(); // and once more
  await expect(page.getByRole("heading", { name: "Who isn't feeling well?" })).toBeVisible();
});

test("nothing is asked or booked for the wrong pet after one has died", async ({ page, demo }) => {
  await demo("full");
  await passAway(page, PET.olive, "Olive");
  await open(page, `/app/visits/${VISIT.completed}`);
  await expect(page.getByText(/Next check/)).toHaveCount(0);

  await page.goto(`/app/check?visit=${VISIT.today}`);
  await expect(page).toHaveURL(`/app/visits/${VISIT.today}`);
  await expect(page.getByRole("heading", { name: "Get ready" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Join video visit" })).toHaveCount(0);
  await page.goto(`/app/visits/${VISIT.today}/room`);
  await expect(page).toHaveURL(`/app/visits/${VISIT.today}`);

  await open(page, `/app/book?pet=${PET.olive}&mode=in_person`);
  const juniper = page.getByRole("radio", { name: "Juniper" });
  await expect(juniper).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Choose a time" })).toBeDisabled();
  await juniper.check({ force: true });
  await expect(page.getByRole("button", { name: "Choose a time" })).toBeEnabled();
});

test("questions and the video room are closed for a visit that is cancelled or not paid", async ({ page, demo }) => {
  await demo("full");
  await page.goto(`/app/check?visit=${VISIT.cancelled}`);
  await expect(page).toHaveURL(`/app/visits/${VISIT.cancelled}`);
  await page.goto(`/app/check?visit=${PET.olive}`);
  await expect(page).toHaveURL("/app/visits");
  for (const id of [VISIT.cancelled, VISIT.unpaid]) {
    await page.goto(`/app/visits/${id}/room`);
    await expect(page).toHaveURL(`/app/visits/${id}`);
  }
});

test("a reminder shows its booking, and comes back when the visit is cancelled", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/reminders");
  await page.getByRole("link", { name: "Book Bordetella booster" }).click();
  await page.getByRole("radio", { name: /Vaccine visit/ }).check({ force: true });
  await holdTime(page);
  await page.getByRole("button", { name: "Pay $45.00" }).click();
  await expect(page.getByText("You're booked")).toBeVisible();

  await open(page, "/app/reminders");
  const row = page.getByRole("listitem").filter({ hasText: "Bordetella booster" });
  await expect(row.getByText(/^Booked for/)).toBeVisible();
  await expect(row.getByRole("link", { name: /^Book / })).toHaveCount(0);
  await open(page, "/app");
  await expect(page.getByText("Bordetella booster")).toHaveCount(0);

  await open(page, "/app/reminders");
  await row.getByRole("link", { name: /See visit/ }).click();
  await page.getByRole("button", { name: "Cancel visit" }).click();
  await page.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByText("Canceled")).toBeVisible();
  await open(page, "/app/reminders");
  await expect(row.getByRole("link", { name: /^Book / })).toBeVisible();
});

test("a reminder can be marked as done and a snooze stopped, and both undone", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/reminders");
  const button = (name: string) => page.getByRole("button", { name: `${name} Bordetella booster` });
  await button("Snooze 7 days").click();
  await expect(page.getByText(/Snoozed until/)).toBeVisible();
  await button("Stop snoozing").click();
  await expect(page.getByText(/Snoozed until/)).toHaveCount(0);
  await button("Mark as done").click();
  await expect(button("Mark as not done")).toBeVisible();
  await open(page, `/app/pets/${PET.olive}`);
  await expect(page.getByText("Overdue")).toHaveCount(0);
  await open(page, "/app/reminders");
  await button("Mark as not done").click();
  await expect(button("Mark as done")).toBeVisible();
  await expect(page.getByText(/Overdue by/)).toBeVisible();
});

test("the next check is a reminder, and the visit shows when it is booked", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/visits/${VISIT.completed}`);
  await page.getByRole("link", { name: "Book a visit" }).click();
  await page.getByRole("radio", { name: /Clinic exam/ }).check({ force: true });
  await page.getByRole("button", { name: "Choose a time" }).click();
  await page.locator('label:has(input[name="time"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Reason for the visit")).toHaveValue("Dental check");

  // Going back from the payment gives the time free again and keeps what was typed.
  await page.getByLabel("Reason for the visit").fill("Dental check, left side");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByLabel("Reason for the visit")).toHaveValue("Dental check, left side");
  await expect(page.getByRole("checkbox")).toBeChecked();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("button", { name: "Pay $85.00" }).click();
  await expect(page.getByText("You're booked")).toBeVisible();
  await page.getByRole("link", { name: "See visit" }).click();
  await expect(page.getByRole("heading", { name: "Need something?" })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Add to calendar" }).click()]);
  expect(download.suggestedFilename()).toBe("visit.ics");

  await open(page, "/app/settings");
  await expect(page.getByText("Booking terms: Harbor Animal Clinic")).toHaveCount(3); // the sample has two
  await open(page, `/app/visits/${VISIT.completed}`);
  await expect(page.getByText(/^Booked for/)).toBeVisible();
});

test("another pet does not take over the reason, the check or the clinic", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/reminders");
  await page.getByRole("link", { name: "Book Kidney blood test" }).click();
  await page.getByRole("radio", { name: "Olive" }).check({ force: true });
  await page.getByRole("button", { name: "Choose a time" }).click();
  await page.locator('label:has(input[name="time"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Reason for the visit")).toHaveValue("");
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("radio", { name: "Juniper" }).check({ force: true });
  await page.getByRole("button", { name: "Choose a time" }).click();
  await page.locator('label:has(input[name="time"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Reason for the visit")).toHaveValue("Kidney blood test");
});

test("a clinic that charges later asks for a card once, and Home points back to it", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/payments");
  await expect(page.getByText("Not paid")).toHaveCount(0);
  await open(page, `/app/visits/${VISIT.unpaid}`);
  await expect(page.getByText("Card needed")).toBeVisible();

  const book = async () => {
    await open(page, `/app/book?pet=${PET.olive}&clinic=${CLINIC.saguaro}&mode=in_person`);
    await page.getByRole("button", { name: "Choose a time" }).click();
    await page.locator('label:has(input[name="day"])').last().click();
    await page.locator('label:has(input[name="time"])').first().click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Reason for the visit").fill("Stiff legs");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Continue to card" }).click();
    await expect(page.getByText(/We're holding this time/)).toBeVisible();
  };
  await book();
  await open(page, "/app");
  await page.getByText("Saguaro Pet Hospital needs a card to confirm Olive's visit.").locator("..").getByRole("link", { name: "Save card" }).click();
  await page.getByRole("button", { name: "Save card and book" }).click();
  await expect(page.getByText("Booked").first()).toBeVisible();

  await book();
  await expect(page.getByRole("heading", { name: "Confirm with your saved card" })).toBeVisible();
  await expect(page.getByText("Visa ending 4242")).toBeVisible();
  await page.getByRole("button", { name: "Book with this card" }).click();
  await expect(page.getByText("You're booked")).toBeVisible();
  await open(page, "/app/payments");
  await expect(page.getByRole("listitem").filter({ hasText: "Visa ending 4242" }).filter({ hasText: "Saguaro" })).toHaveCount(1);
});

test("a booking left at the payment step is listed as not paid", async ({ page, demo }) => {
  await demo("empty");
  await open(page, "/app/pets/new");
  await page.getByLabel("Name", { exact: true }).fill("Otis");
  await page.getByLabel("Kind of animal").selectOption("dog");
  await page.getByRole("button", { name: "Add pet" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Otis" })).toBeVisible();
  await open(page, "/app/book?mode=in_person");
  await expect(page.getByRole("radio", { name: "Otis" })).toBeChecked();
  await page.getByRole("button", { name: "Choose a time" }).click();
  await page.locator('label:has(input[name="day"])').last().click();
  await page.locator('label:has(input[name="time"])').first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Reason for the visit").fill("First exam");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByText(/We're holding this time/)).toBeVisible();
  await open(page, "/app");
  await expect(page.getByText("$85.00 is due to Harbor Animal Clinic.")).toBeVisible();
  await open(page, "/app/payments");
  await expect(page.getByText("Not paid")).toBeVisible();
  await page.getByRole("link", { name: "Pay now" }).click();
  await expect(page.getByRole("button", { name: "Pay $85.00" })).toBeVisible();
});

test("the camera test stays done after a reload, also when done in the room", async ({ page, demo }) => {
  // The test browser has no camera, so a silent stream stands in for it.
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream; });
  await demo("full");
  await open(page, `/app/visits/${VISIT.today}`);
  await expect(page.getByText("Camera and microphone tested, not done yet")).toBeVisible();
  await open(page, `/app/visits/${VISIT.today}/room`);
  await page.getByRole("button", { name: "Test camera and microphone" }).click();
  await expect(page.getByLabel("Your camera")).toBeVisible();
  await open(page, `/app/visits/${VISIT.today}`);
  await expect(page.getByText("Camera and microphone tested, done")).toBeVisible();
});

test("booking again after cancelling keeps the reminder", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/reminders");
  const book = async () => {
    await page.getByRole("radio", { name: /^Vaccine visit/ }).check({ force: true });
    await page.getByRole("button", { name: "Choose a time" }).click();
    await page.locator('label:has(input[name="day"])').last().click();
    await page.locator('label:has(input[name="time"])').first().click();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByLabel("Reason for the visit")).toHaveValue("Bordetella booster");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Continue to payment" }).click();
    await page.getByRole("button", { name: /^Pay \$/ }).click();
    await page.getByRole("link", { name: "See visit" }).click();
  };
  await page.getByRole("link", { name: "Book Bordetella booster" }).click();
  await book();
  await page.getByRole("button", { name: "Cancel visit" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /cancel/i }).last().click();
  await page.getByRole("link", { name: "Book again" }).click();
  await book();
  await open(page, "/app/reminders");
  await expect(page.getByRole("link", { name: "Book Bordetella booster" })).toHaveCount(0);
  await expect(page.getByText(/^Booked for/)).toBeVisible();
});
