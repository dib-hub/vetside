import AxeBuilder from "@axe-core/playwright";
import { expect, fitsScreen, open, test } from "./demo";
import { THREAD } from "../lib/sample-ids";

test("a computer shows the newest conversation, sends with Enter and stays at the last message", async ({ page, demo }) => {
  await demo("full");
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, "/app/messages");
  const log = page.getByRole("log", { name: "Messages about Video visit" });
  await expect(log.getByText("Today")).toBeVisible();
  await expect(page.getByRole("link", { name: /Video visit/ })).toHaveAttribute("aria-current", "true");
  const box = page.getByLabel("Your message");
  await box.fill("First line");
  await box.press("Shift+Enter");
  await box.pressSequentially("second line");
  await expect(box).toHaveValue("First line\nsecond line");
  for (const text of ["First line\nsecond line", "And one more", "And another", "The last one"]) {
    await box.fill(text);
    await box.press("Enter");
    await expect(box).toHaveValue("");
  }
  await expect(log.getByText("The last one")).toBeInViewport();
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeInViewport();
  await expect(page.getByRole("link", { name: /Video visit/ })).toContainText("You: The last one");
  await box.press("Enter"); // nothing written, nothing sent
  await expect(log.getByText("The last one")).toHaveCount(1);
  // A refresh empties the page title for a moment.
  await expect(async () => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])).toPass({ timeout: 5000 });
});

test("a phone shows the list first, then one conversation with a way back", async ({ page, demo }) => {
  await demo("full");
  await open(page, "/app/messages");
  await expect(page.getByLabel("Your message")).toBeHidden();
  await page.getByRole("link", { name: /Kidney diet/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Kidney diet" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeInViewport();
  await fitsScreen(page);
  await page.getByRole("link", { name: "All conversations" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Messages" })).toBeVisible();
});

test("a photo can be taken out again before sending", async ({ page, demo }) => {
  await demo("full");
  await open(page, `/app/messages?thread=${THREAD.diet}`);
  await page.getByLabel("Add photos").setInputFiles({ name: "bowl.png", mimeType: "image/png", buffer: await page.screenshot() });
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Remove bowl.png" }).click();
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
});
