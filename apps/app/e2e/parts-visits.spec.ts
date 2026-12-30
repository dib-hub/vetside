import AxeBuilder from "@axe-core/playwright";
import { CLINIC, ESTIMATE, OLD_ESTIMATE, PET, THREAD, VISIT } from "@/lib/sample-ids";
import { expect, fitsScreen, open, test } from "./demo";

const book = (pet: string, clinic: string) => `/app/book?pet=${pet}&clinic=${clinic}`;

test("each way a visit can end says what happened and what to do next", async ({ page, demo }) => {
  await demo("owes");
  const pages: [string, string, string | null][] = [
    [VISIT.missed, "It refunds in full when you cancel at least 24 hours before.", "Book again"],
    [VISIT.expired, "You haven't been charged.", "Pick another time"],
    [VISIT.unclosed, "We're waiting for Saguaro Pet Hospital to close it.", null],
    [VISIT.cancelled, "$65.00 was refunded by Harbor Animal Clinic.", "Book again"],
  ];
  for (const [id, text, next] of pages) {
    await open(page, `/app/visits/${id}`);
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.getByRole("link", { name: /^(Book again|Pick another time)$/ })).toHaveCount(next ? 1 : 0);
    if (next) await expect(page.getByRole("link", { name: next })).toHaveAttribute("href", /\/app\/book\?pet=/);
    await fitsScreen(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  }
});

test("a cancelled visit says what happened to the money", async ({ page, demo }) => {
  await demo("full");
  const cancel = async () => {
    await page.getByRole("button", { name: "Cancel visit" }).click();
    await page.getByRole("button", { name: "Yes, cancel it" }).click();
  };
  await open(page, `/app/visits/${VISIT.nextWeek}`);
  await cancel();
  await expect(page.getByText("$85.00 was refunded by Harbor Animal Clinic.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Book again" })).toHaveAttribute("href", book(PET.juniper, CLINIC.harbor));

  await open(page, `/app/visits/${VISIT.unpaid}`);
  await cancel();
  await expect(page.getByText("You weren't charged.")).toBeVisible();

  // Mission Hills Vets gives no refunds.
  await open(page, "/app/settings");
  await page.getByText("Link another clinic").click();
  await page.getByLabel("Find your clinic").fill("mission");
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await page.getByRole("button", { name: "Link Mission Hills Vets" }).click();
  await expect(page.getByRole("button", { name: "Unlink Mission Hills Vets" })).toBeVisible();
  await open(page, book(PET.olive, CLINIC.mission));
  await page.getByRole("radio", { name: /Clinic exam/ }).check({ force: true });
  await page.getByRole("button", { name: "Choose a time" }).click();
  await page.locator('label:has(input[name="day"])').last().click();
  await page.locator('label:has(input[name="time"])').last().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Reason for the visit").fill("Itchy ears");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("button", { name: "Pay $78.00" }).click();
  await page.getByRole("link", { name: "See visit" }).click();
  await cancel();
  await expect(page.getByText("$78.00 was not refunded. Mission Hills Vets doesn't refund cancelled visits.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Book again" })).toBeVisible();

  // A clinic that is no longer linked cannot be booked again.
  const visit = new URL(page.url()).pathname;
  await open(page, "/app/settings");
  await page.getByRole("button", { name: "Unlink Mission Hills Vets" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Unlink" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await open(page, visit);
  await expect(page.getByText("$78.00 was not refunded.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Book again" })).toHaveCount(0);
});

test("a rating can be read again and changed", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/visits/${VISIT.completed}`);
  await page.getByText("2 stars").click({ force: true });
  await page.getByLabel("Anything to add?").fill("Waited 40 minutes");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("You gave 2 stars.")).toBeVisible();
  await expect(page.getByText("Waited 40 minutes")).toBeVisible();
  await page.getByRole("button", { name: "Change", exact: true }).click();
  await page.getByText("5 stars").click({ force: true });
  await page.getByRole("button", { name: "Go back" }).click();
  await expect(page.getByText("You gave 2 stars.")).toBeVisible();
  await page.getByRole("button", { name: "Change", exact: true }).click();
  await expect(page.getByLabel("Anything to add?")).toHaveValue("Waited 40 minutes");
  await page.getByText("4 stars").click({ force: true });
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("You gave 4 stars.")).toBeVisible();
});

test("last year's visit has its summary, and its old estimate cannot be accepted", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/visits/${VISIT.lastYear}`);
  await expect(page.getByText("Juniper is doing well for her age.")).toBeVisible();
  await page.getByRole("link", { name: "See estimate" }).click();
  await expect(page).toHaveURL(`/app/estimates/${OLD_ESTIMATE}`);
  await expect(page.getByText("This estimate is more than 30 days old.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Accept/ })).toHaveCount(0);
});

test("an accepted estimate shows its paid deposit, and both sides link to each other", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/estimates/${ESTIMATE}`);
  await page.getByRole("button", { name: /Accept/ }).click();
  await page.getByRole("button", { name: "Pay $160.00" }).click();
  await expect(page.getByText("Deposit of $160.00")).toBeVisible();
  await expect(page.getByText("Deposit now")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Receipt" })).toHaveAttribute("href", /receipt/);

  await open(page, "/app/notifications");
  await page.getByRole("link", { name: "Receipt for Dental cleaning under anaesthetic (unread)" }).click();
  await expect(page).toHaveURL("/app/payments");
  await page.getByRole("link", { name: "See estimate Dental cleaning under anaesthetic" }).click();
  await expect(page).toHaveURL(`/app/estimates/${ESTIMATE}`);
});

test("a declined estimate keeps the reason, and its conversation leads back to it", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/estimates/${ESTIMATE}`);
  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByText("Second opinion").click();
  await page.getByRole("button", { name: "Send answer" }).click();
  await expect(page.getByText("Your reason: Second opinion")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Your reason: Second opinion")).toBeVisible();

  await page.getByRole("button", { name: "Talk to the clinic" }).click();
  await expect(page.getByRole("link", { name: "See estimate" })).toHaveAttribute("href", `/app/estimates/${ESTIMATE}`);
  // Nothing was written, so no conversation is left behind.
  await open(page, "/app/messages");
  await expect(page.getByRole("link", { name: /Kidney diet/ })).toBeVisible();
  await expect(page.getByText("Estimate: Dental cleaning")).toHaveCount(0);
});

test("photos open large, extra ones are reported, and a photo alone is named in the list", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/messages?thread=${THREAD.today}`);
  const buffer = await page.screenshot();
  const photo = (n: number) => ({ name: `paw-${n}.png`, mimeType: "image/png", buffer });
  await page.getByLabel("Add photos").setInputFiles([1, 2, 3, 4, 5, 6, 7].map(photo));
  await expect(page.getByText("2 files were left out. You can add up to 5.")).toBeVisible();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  const small = page.getByRole("button", { name: "Photo 1" });
  await expect(small).toBeVisible();
  await expect(page.getByText("2 files were left out.")).toHaveCount(0);
  await small.click();
  const large = page.getByRole("dialog", { name: "Photo 1" }).getByRole("img");
  await expect(large).toBeVisible();
  expect((await large.boundingBox())?.height).toBeGreaterThan(192);
  await page.getByRole("button", { name: "Close" }).click();
  await open(page, "/app/messages");
  await expect(page.getByRole("link", { name: /Video visit/ })).toContainText("5 photos");
});

test("opening the page a notification is about marks it as read", async ({ page, demo }) => {
  await demo("full");
  const bell = page.getByRole("link", { name: /^Notifications/ });
  await open(page, "/app/messages");
  let before = (await bell.textContent()) ?? "";
  await page.getByRole("link", { name: /Video visit/ }).click();
  await expect(bell).not.toHaveText(before);
  before = (await bell.textContent()) ?? "";
  await open(page, `/app/visits/${VISIT.completed}`);
  await expect(bell).not.toHaveText(before);
  await open(page, "/app/notifications");
  await expect(page.getByRole("link", { name: "lab-results-november.pdf is ready to review (unread)" })).toBeVisible(); // not opened yet
  await expect(page.getByRole("link", { name: "New message from Harbor Animal Clinic" })).not.toContainText("unread");
  await expect(page.getByRole("link", { name: "Olive's visit summary is ready" })).not.toContainText("unread");
});

test("a late payment leaves a receipt and no unread request for money", async ({ page, demo }) => {
  await demo("owes");
  await open(page, `/app/visits/${VISIT.owed}`);
  await page.getByRole("button", { name: "Pay $40.00" }).click();
  await expect(page.getByRole("heading", { name: "Payment due" })).toHaveCount(0);
  await open(page, "/app/notifications");
  await expect(page.getByRole("link", { name: "Receipt for Advice by video (unread)" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Advice by video didn't go through/ })).not.toContainText("unread");
});

test("removing a card names the visit that depends on it", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/visits/${VISIT.unpaid}`);
  await page.getByRole("button", { name: "Save card and book" }).click();
  await expect(page.getByText("Booked").first()).toBeVisible();
  await open(page, "/app/payments");
  const card = (clinic: string) => page.getByRole("listitem").filter({ hasText: "Visa ending 4242" }).filter({ hasText: clinic });
  await card("Harbor").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("dialog")).toContainText("You'll need to add a card again for your next visit.");
  await page.getByRole("button", { name: "Go back" }).click();
  await card("Saguaro").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("dialog")).toContainText("is charged to this card. Without it, the clinic will send you a link to pay.");
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(card("Saguaro")).toHaveCount(0);
});
