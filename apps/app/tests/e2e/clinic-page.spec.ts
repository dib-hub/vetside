import { expect, type Page, test } from "@playwright/test";
import { expectFitsAndIsAccessible, signInAs } from "./helpers";

const CLINIC_PAGE = "/clinic/settings/clinic-page";
const PIXEL =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const card = (page: Page) => page.getByRole("region", { name: "Public page" });
const preview = (page: Page) => page.getByRole("region", { name: "Preview" });
const openSettings = async (page: Page) => {
  await page.getByRole("navigation").getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
};
const publish = (page: Page) => page.getByRole("button", { name: "Publish clinic page" });

test("the page is published only after the required setup steps, and taken offline after asking", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(CLINIC_PAGE);
  await expect(card(page)).toContainText("Not published");
  await expect(card(page)).toContainText("Address: /c/harbor-lane");
  await expect(card(page)).toContainText("In this demo the address does not open");
  await expect(card(page).getByRole("listitem")).toHaveText(["Emergency partner", "Rules"]);
  await expect(publish(page)).toBeDisabled();

  // Finishing a step in Settings or in the setup counts for both.
  await openSettings(page);
  await page.getByRole("link", { name: /^Emergency partner/ }).click();
  await page.getByLabel("Hospital name").fill("Example Emergency Hospital");
  await page.getByLabel("Phone").fill("415 555 0190");
  await page.getByLabel("Address").fill("300 Example Road, San Francisco, CA 94110");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Done\. The demo does not save changes/)).toBeVisible();
  await openSettings(page);
  await page.getByRole("link", { name: /^Clinic page/ }).click();
  await expect(card(page).getByRole("listitem")).toHaveText(["Rules"]);
  await card(page).getByRole("link", { name: "Rules" }).click();
  await page.getByRole("button", { name: "I have read these rules" }).click();
  await expect(publish(page)).toBeEnabled();

  await page.getByRole("link", { name: "Back to the console" }).click();
  await openSettings(page);
  await page.getByRole("link", { name: /^Clinic page/ }).click();
  await publish(page).click();
  await expect(page.getByRole("heading", { name: "Public page" })).toBeFocused();
  await expect(card(page).getByRole("status")).toHaveText("Your clinic page is published.");

  await page.getByRole("button", { name: "Take it offline" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Take the clinic page offline?" });
  await dialog.getByRole("button", { name: "Keep it online" }).click();
  await expect(page.getByRole("button", { name: "Take it offline" })).toBeFocused();
  await page.getByRole("button", { name: "Take it offline" }).click();
  await dialog.getByRole("button", { name: "Take it offline" }).click();
  await expect(card(page).getByRole("status")).toHaveText("Your clinic page is offline.");
  await expect(page.getByRole("heading", { name: "Public page" })).toBeFocused();
  await expect(publish(page)).toBeEnabled();
});

test("the preview follows the form, and mistakes are explained", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(CLINIC_PAGE);
  for (const name of ["Dr. Anika Patel", "Dr. Marcus Reyes", "Jo Lindqvist"]) await expect(preview(page)).toContainText(name);
  await expect(preview(page)).not.toContainText("Sam Okafor");

  const intro = page.getByLabel("Introduction");
  await expect(async () => {
    await intro.fill("");
    await intro.fill("A small clinic by the bay.");
    await expect(preview(page)).toContainText("A small clinic by the bay.", { timeout: 1000 });
  }).toPass();
  await expect(card(page)).toContainText("You have changes that are not saved. Publishing shows what you saved last.");
  await intro.fill(" ");
  await page.getByRole("button", { name: "Add a question" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(intro).toBeFocused();
  await expect(intro).toHaveAccessibleDescription(/Write a few words about your clinic\./);
  const added = page.getByRole("group", { name: "Question 3" });
  await expect(added.getByLabel("Answer")).toHaveAccessibleDescription("Enter the answer.");

  await intro.fill("A small clinic by the bay.");
  await added.getByLabel("Question", { exact: true }).fill("Do you see birds?");
  await added.getByLabel("Answer").fill("Ask us first.");
  await expect(preview(page)).toContainText("Do you see birds?");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Done\. The demo does not save changes/)).toBeVisible();
  await expect(card(page)).not.toContainText("You have changes that are not saved.");
});

test("a photo needs an image and a description", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto(CLINIC_PAGE);
  const photo = page.getByRole("group", { name: "Photo 1" });
  await expect(async () => {
    await page.getByRole("button", { name: "Add a photo" }).click();
    await expect(photo).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.getByRole("button", { name: "Save changes" }).click();
  const chooseImage = photo.getByRole("button", { name: "Choose an image" });
  await expect(chooseImage).toBeFocused();
  await expect(chooseImage).toHaveAccessibleDescription(/Choose a photo\./);
  await expect(photo.getByLabel("What the photo shows")).toHaveAccessibleDescription(/Say what the photo shows\./);

  const choose = async (content: Buffer) => {
    const chooser = page.waitForEvent("filechooser");
    await chooseImage.click();
    await (await chooser).setFiles({ name: "desk.png", mimeType: "image/png", buffer: content });
  };
  await choose(Buffer.from("not an image"));
  await expect(photo.getByText("Choose a PNG, JPEG or WebP image of 20 MB or less.")).toBeVisible();
  await choose(Buffer.from(PIXEL, "base64"));
  await expect(photo.getByRole("alert").filter({ hasText: /^Choose a/ })).toHaveCount(0);
  await photo.getByLabel("What the photo shows").fill("Our front desk");
  await expect(preview(page).getByRole("img", { name: "Our front desk" })).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Done\. The demo does not save changes/)).toBeVisible();
});

for (const width of [1280, 768, 375]) {
  test(`the clinic page editor fits ${width}px and has no accessibility issues`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await signInAs(page, "clinic_admin");
    await page.goto(CLINIC_PAGE);
    await expect(async () => {
      await page.getByRole("button", { name: "Add a photo" }).click();
      await expect(page.getByRole("group", { name: "Photo 1" })).toBeVisible({ timeout: 1000 });
    }).toPass();
    await expectFitsAndIsAccessible(page, width);
  });
}
