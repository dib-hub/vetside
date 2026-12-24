import { expect, type Page, test } from "@playwright/test";
import { expectFitsAndIsAccessible, signInAs } from "./helpers";

const referral = (number: number) => `/clinic/referrals/b0000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
const PEPPER = referral(1);
const PEARL = referral(3);
const CLOVER = referral(4);
const BELLA = referral(6);
const section = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** Opens the panel for a step. The first click can come before the script has loaded. */
async function openStep(page: Page, name: string) {
  await expect(async () => {
    await page.getByRole("main").getByRole("button", { name }).click();
    await expect(page.getByRole("dialog", { name })).toBeVisible({ timeout: 500 });
  }).toPass();
  return page.getByRole("dialog", { name });
}

test("a vet refers a pet from its visit, with confirmed records only", async ({ page }) => {
  await signInAs(page, "vet");
  // Moose's visit. Moose has an item that the owner has not confirmed.
  await page.goto("/clinic/referrals/new?visit=30000000-0000-4000-8000-000000000009");
  await expect(page.getByText("Moose, Dog, Bernese Mountain Dog")).toBeVisible();
  await expect(page.getByText(/because the owner has not confirmed/)).toBeVisible();
  await expect(page.getByText("The link works for 30 days.")).toBeVisible();

  const send = page.getByRole("button", { name: "Send referral" });
  await expect(async () => {
    await send.click();
    await expect(page.getByText("Choose a clinic, or enter one that is not listed.")).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(page.getByText("Say why you refer this pet, and what you want to know.")).toBeVisible();
  await expect(page.getByText("Choose how soon the pet should be seen.")).toBeVisible();

  await page.getByLabel("Search clinics").fill("zebra");
  await expect(page.getByText("No clinic matches.")).toBeVisible();
  await page.getByLabel(/A clinic that is not listed/).check();
  await send.click();
  await expect(page.getByLabel("Email address", { exact: true })).toHaveAccessibleDescription(/Enter an email address/);

  await page.getByLabel("Search clinics").fill("joints");
  await expect(page.getByText("1 clinic shown")).toBeVisible();
  await page.getByLabel(/Pacific Animal Orthopedics/).check();
  await page.getByLabel("Reason for the referral").fill("Please take X-rays of both hips.");
  await page.getByLabel(/^Soon/).check();
  const records = page.getByRole("group", { name: "Records to share" });
  await records.getByLabel(/Hip arthritis/).check();
  const count = await records.getByRole("checkbox", { checked: true }).count();
  await send.click();
  const dialog = page.getByRole("alertdialog", { name: "Send this referral to Pacific Animal Orthopedics?" });
  await expect(dialog).toContainText(`${count} record`);
  await expect(dialog).toContainText("This demo sends nothing.");
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(send).toBeFocused();
  await send.click();
  await dialog.getByRole("button", { name: "Send referral" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Referral for Moose" })).toBeVisible();
  await expect(page.getByText(/^The referral is saved in this tab/)).toBeFocused();
  await expect(section(page, "Shared records")).toContainText("Hip arthritis");
  await expect(section(page, "Shared records")).toContainText("works until Feb 13, 2027");
  await expect(section(page, "History")).toContainText("Dr. Anika Patel, for your clinic");
  await page.getByRole("main").getByRole("link", { name: "Referrals" }).click();
  await expect(page.getByRole("tab", { name: "Outgoing (6)" })).toBeVisible();

  // The next referral starts empty, also when it is for the same pet.
  await page.getByRole("link", { name: "Create referral" }).click();
  await page.getByLabel("Patient", { exact: true }).fill("moose");
  await page.getByRole("button", { name: /Moose/ }).click();
  await expect(page.getByLabel("Search clinics").filter({ visible: true })).toBeFocused();
  await expect(page.getByLabel("Reason for the referral")).toHaveValue("");
  await expect(page.getByLabel(/Pacific Animal Orthopedics/)).not.toBeChecked();
  await page.getByRole("link", { name: "Choose another patient" }).click();
  await expect(page.getByLabel("Patient", { exact: true })).toBeFocused();
});

test("the team writes down what it heard by phone, and closes the referral", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/referrals");
  await expect(page.getByRole("tabpanel").getByRole("link").first()).toContainText("No update for 10 days");
  await page.goto(PEARL);
  await expect(page.getByText("No update for 10 days")).toBeVisible();
  const panel = await openStep(page, "Record report");
  await panel.getByRole("button", { name: "Record report" }).click();
  const note = panel.getByLabel("What did they find, and what comes next?");
  await expect(note).toHaveAccessibleDescription("Write this down. It stays with the referral.");
  await note.fill("Iodine suits her. She goes in on January 25.");
  await panel.getByRole("button", { name: "Record report" }).click();

  await expect(page.getByText("The referral is now at “Report back”.")).toBeVisible();
  await expect(page.getByText("No update for 10 days")).toHaveCount(0);
  await expect(section(page, "History")).toContainText("Iodine suits her.");
  await expect(page.getByRole("button", { name: "Close referral" })).toBeFocused();

  const closing = await openStep(page, "Close referral");
  await closing.getByRole("button", { name: "Close referral" }).click();
  await expect(page.getByText("The referral is now at “Closed”.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "History" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Close referral" })).toHaveCount(0);
});

test("a referral that ends early needs a reason", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto(PEPPER);
  const panel = await openStep(page, "Close referral");
  await panel.getByRole("button", { name: "Close referral" }).click();
  await expect(panel.getByLabel("How did it end?")).toHaveAccessibleDescription(/Write this down/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("main").getByRole("button", { name: "Close referral" })).toBeFocused();

  // The link of an older referral has run out.
  await page.goto(CLOVER);
  await expect(section(page, "Shared records")).toContainText("stopped working on Jan 10, 2027");
});

test("your team moves an incoming referral along, and the other clinic closes it", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/referrals");
  await expect(async () => {
    await page.getByRole("tab", { name: "Incoming (2)" }).click();
    await expect(page.getByRole("link", { name: /Bella/ })).toBeVisible({ timeout: 500 });
  }).toPass();
  expect(new URL(page.url()).search).toBe("?tab=incoming");
  await page.getByRole("link", { name: /Bella/ }).click();
  await expect(page).toHaveURL(BELLA);
  await expect(page.getByText("Bella is not a patient of your clinic yet.")).toBeVisible();

  for (const [step, words] of [
    ["Mark as received", ""],
    ["Set appointment", "January 18, 9:00 AM"],
    ["Report back", "The wound has healed. Stitches are out."],
  ]) {
    const panel = await openStep(page, step);
    if (words) await panel.getByRole("textbox").fill(words);
    await panel.getByRole("button", { name: step }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await expect(page.getByText("Twin Peaks Pet Hospital closes the referral.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Close referral" })).toHaveCount(0);
  await page.getByRole("main").getByRole("link", { name: "Referrals" }).click();
  await expect(page.getByRole("tab", { name: "Incoming (2)" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("link", { name: /Bella/ })).toContainText("Report back");
});

test("a clinic admin reads and sets when a referral is highlighted", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/referrals");
  await expect(page.getByRole("link", { name: "Create referral" })).toHaveCount(0);
  await expect(page.getByText(/^No update for/)).toHaveCount(1);
  const days = page.getByLabel("Days without an update");
  await expect(async () => {
    await days.fill("0");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(days).toHaveAccessibleDescription(/Enter 1 to 90 days\./, { timeout: 500 });
  }).toPass();
  await days.fill("3");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^No update for/)).toHaveCount(2);

  await page.getByRole("link", { name: /Clover/ }).click();
  await expect(page.getByText("No update for 3 days")).toBeVisible();
  await expect(page.getByText("Only vets and nurses can move a referral along.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Close referral" })).toHaveCount(0);
});

test("the front desk cannot open referrals, and an admin cannot create one", async ({ page }) => {
  await signInAs(page, "front_desk");
  for (const path of ["/clinic/referrals", PEARL, "/clinic/referrals/new"]) {
    await page.goto(path);
    await expect(page.getByRole("link", { name: "Back to Today" })).toBeVisible();
    await expect(page.getByText("Marin Internal Medicine")).toHaveCount(0);
  }
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/referrals/new");
  await expect(page.getByRole("button", { name: "Send referral" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Back to Today" })).toBeVisible();
});

for (const width of [1280, 768, 375]) {
  test(`the referral screens fit and are accessible at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await signInAs(page, "vet");
    for (const [path, heading] of [
      ["/clinic/referrals", "Referrals"],
      ["/clinic/referrals/new", "New referral"],
      ["/clinic/referrals/new?visit=30000000-0000-4000-8000-000000000009", "New referral"],
      [PEARL, "Referral for Pearl"],
      ["/clinic/referrals/unknown", "Page not found"],
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expectFitsAndIsAccessible(page, width);
    }
  });
}
