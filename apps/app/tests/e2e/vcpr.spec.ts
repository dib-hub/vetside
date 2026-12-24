import { expect, type Page, test } from "@playwright/test";
import { expectFitsAndIsAccessible, signInAs } from "./helpers";

const rowOf = (page: Page, pet: string) =>
  page.getByRole("row").filter({ has: page.getByRole("rowheader").filter({ hasText: pet }) });
const pets = (page: Page) => page.getByRole("rowheader").getByRole("link");

/** Ticks a pet. The first click can come before the script has loaded. */
async function select(page: Page, pet: string, count: number) {
  await expect(async () => {
    await page.getByLabel(`Select ${pet}`, { exact: true }).setChecked(true);
    await expect(page.getByText(`${count} selected`)).toBeVisible({ timeout: 500 });
  }).toPass();
}

test("a nurse finds who needs an exam and sends the reminders", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/vcpr");
  await expect(page.getByRole("heading", { level: 1, name: "VCPR tracker" })).toBeVisible();
  await expect(pets(page).first()).toHaveText("Pascal");
  await expect(pets(page).last()).toHaveText("Bruno");
  await expect(rowOf(page, "Pascal")).toContainText("Nov 20, 2025");
  await expect(rowOf(page, "Pascal")).toContainText("Expired");
  await expect(rowOf(page, "Shadow")).toContainText("Nevada");
  await expect(rowOf(page, "Shadow")).toContainText("No checked rule, so any exam counts as expired");

  const remind = page.getByRole("button", { name: "Send exam reminder" });
  await expect(async () => {
    await remind.click();
    await expect(page.getByText("Select at least one patient first.")).toBeVisible({ timeout: 500 });
  }).toPass();
  await select(page, "Pascal", 1);
  await expect(page.getByText("Select at least one patient first.")).toHaveCount(0);
  await select(page, "Kiwi", 2);
  await select(page, "Bruno", 3);
  await remind.click();
  const dialog = page.getByRole("alertdialog", { name: "Send 2 exam reminders?" });
  await expect(dialog).toContainText("Pascal and Kiwi");
  await expect(dialog).toContainText("Left out: Bruno (has died).");
  await dialog.getByRole("button", { name: "Not now" }).click();
  await expect(remind).toBeFocused();
  await expect(page.getByText("3 selected")).toBeVisible();

  await remind.click();
  await dialog.getByRole("button", { name: "Send exam reminder" }).click();
  await expect(page.getByText("2 reminders are marked as sent. This demo sends nothing.")).toBeVisible();
  await expect(remind).toBeFocused();
  await expect(rowOf(page, "Kiwi")).toContainText("Reminded Jan 14, 2027");

  // Nobody is reminded twice.
  await page.getByLabel("Select Kiwi", { exact: true }).check();
  await remind.click();
  await expect(page.getByRole("alert").filter({ hasText: "Kiwi (already reminded)" })).toBeVisible();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});

test("the filters are in the address, and only what is shown can be selected", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic/vcpr?status=expiring");
  await expect(pets(page)).toHaveText(["Kiwi", "Peanut"]);
  await expect(async () => {
    await page.getByLabel("Select all shown").setChecked(true);
    await expect(page.getByText("2 selected")).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByLabel("Status", { exact: true }).selectOption("Expired");
  await expect(pets(page)).toHaveText(["Pascal", "Shadow"]);
  await expect(page.getByText("None selected")).toBeVisible();
  await page.getByLabel("Lives in").selectOption("Nevada");
  await expect(pets(page)).toHaveText(["Shadow"]);
  expect(new URL(page.url()).search).toBe("?status=expired&region=US-NV");

  await page.getByLabel("Search patients").fill("kiwi");
  await expect(page.getByRole("heading", { name: "No patients match" })).toBeVisible();
  await page.getByRole("button", { name: "Show all patients" }).click();
  await expect(page.getByLabel("Search patients")).toBeFocused();
  await expect(page.getByText("21 patients shown")).toBeVisible();
});

test("an exam that a vet records in a visit counts here at once", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic/vcpr");
  await expect(rowOf(page, "Rocket")).toContainText("Jan 12, 2028");
  await page.goto("/clinic/visits/30000000-0000-4000-8000-000000000007");
  const record = page.getByRole("button", { name: "Record in-person exam" });
  await expect(async () => {
    await record.click();
    await expect(page.getByRole("alertdialog")).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByRole("alertdialog").getByRole("button", { name: "Record exam" }).click();
  await page.getByRole("link", { name: "VCPR tracker" }).click();
  await expect(rowOf(page, "Rocket")).toContainText("Jan 14, 2028");
});

test("a clinic admin can look but not send, and the front desk cannot open it", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/vcpr");
  await expect(rowOf(page, "Pascal")).toContainText("Expired");
  await expect(page.getByRole("button", { name: "Send exam reminder" })).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(0);

  await signInAs(page, "front_desk");
  await page.goto("/clinic/vcpr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("VCPR tracker");
  await expect(page.getByRole("table")).toHaveCount(0);
});

for (const width of [1280, 768, 375]) {
  test(`the tracker fits and is accessible at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await signInAs(page, "vet");
    await page.goto("/clinic/vcpr");
    await expect(page.getByRole("table")).toBeVisible();
    await expect(page.getByRole("row")).toHaveCount(22);
    await expectFitsAndIsAccessible(page, width);
    await page.goto("/clinic/vcpr?q=nobody");
    await expect(page.getByRole("heading", { name: "No patients match" })).toBeVisible();
    await expectFitsAndIsAccessible(page, width);
  });
}
