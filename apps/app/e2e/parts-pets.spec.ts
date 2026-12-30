import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { ESTIMATE, PET, VISIT } from "@/lib/sample-ids";
import { expect, fitsScreen, open, test } from "./demo";

const pdf = (name: string) => ({ name, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7 test") });
/** The owner's own calendar day, `back` days ago. */
const day = (back = 0) => new Date(Date.now() - back * 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const shown = (key: string) => new Date(key).toLocaleDateString("en-US", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const olive = `/app/pets/${PET.olive}`;
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const confirm = (page: Page, name: string) => page.getByRole("dialog").last().getByRole("button", { name, exact: true }).click();

test("an item can be typed in with no file, corrected and removed", async ({ page, demo }) => {
  await demo("empty");
  await open(page, "/app/pets/new");
  await page.getByLabel("Name", { exact: true }).fill("Otis");
  await page.getByLabel("Kind of animal").selectOption("dog");
  await button(page, "Add pet").click();
  await expect(page.getByRole("heading", { level: 1, name: "Otis" })).toBeVisible();
  await page.getByRole("link", { name: "Add an allergy" }).click();
  await expect(page.getByLabel("Type")).toHaveValue("allergy");
  const name = page.locator("#new-item-name"); // the form for a new pet is still kept behind this page
  await name.fill("Penicilin");
  await page.locator("#new-item-date").fill("2062-01-05");
  await button(page, "Save to record").click();
  await expect(page.getByText("It can't be in the future")).toBeVisible();
  await page.locator("#new-item-date").fill(day(3));
  await button(page, "Save to record").click();
  await expect(page.getByText("1 item is saved to the record.")).toBeVisible();
  await expect(name).toHaveValue("");
  await page.getByRole("link", { name: "See the timeline" }).click();
  await expect(page.getByText("Added by you")).toBeVisible();

  await page.getByRole("tabpanel").getByRole("button", { name: "Edit Penicilin" }).click();
  await page.getByRole("dialog").getByLabel("Name", { exact: true }).fill("Penicillin");
  await button(page, "Save changes").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Allergic to penicillin" })).toBeVisible();

  await page.getByRole("tabpanel").getByRole("button", { name: "Edit Penicillin" }).click();
  await button(page, "Remove").click();
  await confirm(page, "Remove");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Allergic to")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Add an allergy" })).toBeVisible();
});

test("the clinic's own items can't be edited, but a medicine can be marked as stopped and back", async ({ page, demo }) => {
  await demo("full");
  await open(page, olive);
  await expect(button(page, "Edit Joint supplement")).toHaveCount(0);
  await button(page, "No longer given Joint supplement").click();
  await expect(button(page, "No longer given Joint supplement")).toHaveCount(0);
  await expect(page.getByText("Medicines you stopped are on the timeline.")).toBeVisible();
  await page.getByRole("tab", { name: "Timeline" }).click();
  await expect(page.getByText(`Stopped on ${shown(day())}`)).toBeVisible();
  await button(page, "Still given Joint supplement").click();
  await expect(page.getByText("Stopped on")).toHaveCount(0);
  await page.getByRole("tab", { name: "Overview" }).click();
  await expect(button(page, "No longer given Joint supplement")).toBeVisible();
});

test("a medicine that ended before it was typed in is not a current one", async ({ page, demo }) => {
  await demo("full");
  await open(page, `${olive}/records/new`);
  await button(page, "Edit Carprofen").click();
  await page.getByLabel("Stopped on").fill(day(90));
  await button(page, "Keep changes").click();
  await expect(page.getByText("Choose a day after the start.")).toBeVisible();
  await page.getByLabel("Stopped on").fill(day(35));
  await button(page, "Keep changes").click();
  await expect(page.getByText(`Stopped on ${shown(day(35))}`)).toBeVisible();
  await button(page, "Confirm all").click();
  await expect(page.getByText("4 items are saved to the record.")).toBeVisible();
  await page.getByRole("link", { name: "See the timeline" }).click();
  await expect(page.getByText(`Stopped on ${shown(day(35))}`)).toBeVisible();
  await page.getByRole("tab", { name: "Overview" }).click();
  await expect(button(page, "No longer given Joint supplement")).toBeVisible();
  await expect(button(page, "No longer given Carprofen")).toHaveCount(0);

  await open(page, "/app/notifications");
  await expect(page.getByRole("link", { name: "lab-results-november.pdf is ready to review" })).not.toContainText("unread");
});

test("the weight in the details follows the newest one in the record, in the owner's unit", async ({ page, demo }) => {
  await demo("full");
  const weight = async () => {
    await button(page, "Edit details").click();
    return page.getByRole("dialog").getByLabel("Weight", { exact: true }).inputValue();
  };
  await open(page, olive);
  expect(await weight()).toBe("60.6");
  await page.getByRole("dialog").getByLabel("Weight", { exact: true }).fill("16.1");
  await button(page, "Save changes").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("paragraph").filter({ hasText: "16.1 lb" })).toBeVisible();

  await page.getByText("Show as a list").click();
  await button(page, "Edit Weight").click();
  await expect(page.getByLabel("Result")).toHaveValue("16.1");
  await expect(page.getByLabel("Unit")).toHaveValue("lb");
  await page.getByLabel("Result").fill("61");
  await button(page, "Save changes").click();
  await expect(page.getByRole("img", { name: "Weight over 6 measurements, from 53.1 lb to 61 lb" })).toBeVisible();
  expect(await weight()).toBe("61");
  // An emptied field keeps the weight, because the record still holds it.
  await page.getByRole("dialog").getByLabel("Weight", { exact: true }).fill("");
  await button(page, "Save changes").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("tab", { name: "Timeline" }).click();
  await expect(page.getByText("61 lb", { exact: true })).toBeVisible();

  await button(page, "Edit Weight").click();
  await button(page, "Remove").click();
  await confirm(page, "Remove");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await weight()).toBe("60.6");
});

test("a file nobody could read can be opened, and shows what was saved from it", async ({ page, demo }) => {
  await demo("full");
  await open(page, `${olive}/records/new`);
  await expect(page.getByRole("link", { name: "old-invoice.jpg" })).toHaveAttribute("href", "/sample-record.pdf");
  await button(page, "Enter by hand").click();
  await button(page, "Go back").click();
  await button(page, "Enter by hand").click();
  await page.getByLabel("Name", { exact: true }).fill("Dental X-ray");
  await page.getByLabel("Date").fill(day(20));
  await button(page, "Save to record").click();
  await expect(page.getByText("1 item saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByText(/^Dental X-ray, /)).toBeVisible();
  await expect(button(page, "Edit Dental X-ray")).toBeVisible();
  await button(page, "Done with this file").click();
  await expect(page.getByText("1 item is saved to the record.")).toBeVisible();
  await expect(page.getByRole("link", { name: "old-invoice.jpg" })).toHaveCount(0);
});

test("the Records tab follows the reading, and a file that failed sends a notice", async ({ page, demo }) => {
  await demo("full");
  await open(page, `${olive}/records/new`);
  await page.locator('input[type="file"][multiple]').setInputFiles([pdf("card.pdf"), pdf("blurry.pdf")]);
  await expect(page.getByText("Reading").first()).toBeVisible();
  await page.getByRole("link", { name: "Olive", exact: true }).click();
  const row = (name: string) => page.getByRole("listitem").filter({ hasText: name });
  await expect(row("card.pdf")).toContainText("Needs review", { timeout: 10_000 });
  await expect(row("blurry.pdf")).toContainText("Failed");
  await open(page, "/app/notifications");
  await page.getByRole("link", { name: "We couldn't read blurry.pdf. You can enter it by hand." }).click();
  await expect(page).toHaveURL(/\/records\/new\?file=[\w-]{36}$/);
  await expect(button(page, "Enter by hand")).toHaveCount(2);
});

test("removing a file takes its items and its notice with it", async ({ page, demo }) => {
  await demo("full");
  await open(page, `${olive}/records/new`);
  await page.getByLabel("Leptospirosis").check();
  await button(page, "Confirm 1 selected").click();
  await expect(page.getByText("1 item is saved to the record.")).toBeVisible();
  await open(page, `${olive}?tab=records`);
  await button(page, "Remove lab-results-november.pdf").click();
  await expect(page.getByText("The item saved from it will be deleted too.")).toBeVisible();
  await confirm(page, "Remove");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "lab-results-november.pdf" })).toHaveCount(0);
  await page.getByRole("tab", { name: "Timeline" }).click();
  await expect(page.getByRole("link", { name: "See source Bordetella" })).toBeVisible();
  await expect(page.getByText("Leptospirosis")).toHaveCount(0);
  await open(page, "/app/notifications");
  await expect(page.getByText("lab-results-november.pdf")).toHaveCount(0);
});

test("forms can be left without saving, and insurance is checked and removed", async ({ page, demo }) => {
  await demo("full");
  await open(page, olive);
  await button(page, /^Change$/).click();
  await page.getByLabel("Insurance company").fill("");
  await button(page, "Save changes").click();
  await expect(page.getByText("Please fill this in.")).toBeVisible();
  await button(page, "Go back").click();
  await expect(page.getByText("Figwood Pet Insurance")).toBeVisible();
  await button(page, /^Change$/).click();
  await expect(page.getByLabel("Insurance company")).toHaveValue("Figwood Pet Insurance");
  await button(page, "Go back").click();
  await button(page, "Remove insurance").click();
  await confirm(page, "Remove");
  await expect(page.getByText("No insurance added")).toBeVisible();
  await button(page, "Add insurance").click();
  await expect(page.getByLabel("Policy number")).toHaveValue("");

  await page.getByRole("tab", { name: "Care card" }).click();
  await button(page, "Edit care card").click();
  await page.getByLabel("Feeding").fill("Nothing");
  await button(page, "Go back").click();
  await expect(page.getByText("One cup of dry food at 7 AM")).toBeVisible();

  await open(page, `${olive}/records/new`);
  await button(page, "Edit Weight").click();
  await expect(button(page, "Confirm all")).toBeDisabled();
  await button(page, "Go back").click();
  await expect(button(page, "Confirm all")).toBeEnabled();
});

test("when a pet dies, booked visits are named, unpaid ones let go, and it can be corrected or taken back", async ({ page, demo }) => {
  await demo("full");
  await open(page, olive);
  await button(page, "Olive has passed away").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("One visit stays booked.");
  await expect(dialog).toContainText("One visit you haven't paid for will be canceled.");
  await page.getByLabel("Date", { exact: true }).fill("2001-01-01");
  await expect(page.getByText("This can't be before the date of birth.")).toBeVisible();
  await expect(button(page, "Stop reminders")).toBeDisabled();
  await page.getByLabel("Date", { exact: true }).fill(day(2));
  await button(page, "Stop reminders").click();
  await expect(page.getByText("In memory of Olive")).toBeVisible();
  await expect(page.getByText(`– ${shown(day(2))}`)).toBeVisible();
  await expect(page.getByText("A visit is still booked.")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Video visit, / })).toHaveAttribute("href", `/app/visits/${VISIT.today}`);
  await expect(page).toHaveTitle(/./); // gone for a moment while the page refreshes after saving
  expect((await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  await fitsScreen(page);

  await button(page, "Change the date").click();
  await page.getByLabel("Date", { exact: true }).fill(day(5));
  await button(page, "Save changes").click();
  await expect(page.getByText(`– ${shown(day(5))}`)).toBeVisible();

  await open(page, `/app/estimates/${ESTIMATE}`);
  await expect(page.getByText("Olive has passed away, so there's nothing to pay here.")).toBeVisible();
  await expect(button(page, /Accept/)).toHaveCount(0);
  await open(page, "/app/payments");
  await expect(page.getByText("Not paid")).toHaveCount(0);

  await open(page, olive);
  await button(page, "This was a mistake").click();
  await confirm(page, "Bring it back");
  await expect(page.getByText("In memory of Olive")).toHaveCount(0);
  await page.getByRole("link", { name: "Overdue see reminders" }).click();
  await expect(button(page, "Snooze 7 days Bordetella booster")).toBeVisible();
  await open(page, `/app/estimates/${ESTIMATE}`);
  await expect(button(page, /Accept/)).toBeVisible();
});

test("a pet added by mistake can be removed, one with visits can't", async ({ page, demo }) => {
  await demo("full");
  await open(page, olive);
  await expect(button(page, "Remove this pet")).toHaveCount(0);
  await open(page, "/app/pets/new");
  await page.getByLabel("Name", { exact: true }).fill("Mistake");
  await page.getByLabel("Kind of animal").selectOption("cat");
  await button(page, "Add pet").click();
  await button(page, "Remove this pet").click();
  await confirm(page, "Remove");
  await expect(page).toHaveURL("/app/pets");
  await expect(page.getByRole("link", { name: /Olive/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Mistake/ })).toHaveCount(0);
});

test("every row of the latest records on Home opens what it is about", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app");
  await expect(page.getByRole("link", { name: "Clinic exam, Olive" })).toHaveAttribute("href", `/app/visits/${VISIT.completed}`);
  await expect(page.getByRole("link", { name: "Weight, Juniper" })).toHaveAttribute("href", `/app/pets/${PET.juniper}?tab=timeline`);
  await open(page, `${olive}/records/new`);
  await button(page, "Edit Leptospirosis").click();
  await page.getByLabel("Date").fill(day());
  await button(page, "Keep changes").click();
  await button(page, "Confirm all").click();
  await expect(page.getByText("4 items are saved to the record.")).toBeVisible();
  await open(page, "/app");
  await expect(page.getByRole("link", { name: "Leptospirosis, Olive" })).toHaveAttribute("href", "/sample-record.pdf#page=1");
});
