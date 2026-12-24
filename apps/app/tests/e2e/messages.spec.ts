import { expect, type Page, test } from "@playwright/test";
import { expectFitsAndIsAccessible, signInAs } from "./helpers";

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const photo = (name: string, buffer = PNG) => ({ name, mimeType: "image/png", buffer });

const list = (page: Page) => page.getByRole("region", { name: "Conversations" });
const thread = (page: Page, pet: string) => list(page).getByRole("link", { name: new RegExp(`^${pet}`) });

/** The page answers clicks once its script has loaded, so the first click is repeated until it does. */
async function open(page: Page, pet: string) {
  const heading = page.getByRole("heading", { level: 2, name: pet, exact: true });
  await expect(async () => {
    await thread(page, pet).click();
    await expect(heading).toBeFocused({ timeout: 1000 });
  }).toPass();
}

test("opening a conversation marks it as read, and the list says what is left", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/messages");
  await expect(list(page).getByText(/\d unread/)).toHaveText(["1 unread", "1 unread", "2 unread", "1 unread"]);
  await open(page, "Saffron");
  await expect(page.getByText("Sent because the clinic was closed.")).toBeVisible();
  await expect(page.getByText("Photo: shelter-papers-1.jpg")).toBeVisible();
  await expect(thread(page, "Saffron")).not.toContainText("unread");
  await expect(thread(page, "Saffron")).toHaveAttribute("aria-current", "true");
  await expect(page).toHaveURL(/thread=d0000000/);

  await page.goBack();
  await expect(page.getByRole("heading", { name: "No conversation open" })).toBeVisible();
  await expect(thread(page, "Saffron")).toBeFocused();
});

test("a conversation can be put back as unread", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/messages");
  await open(page, "Saffron");
  await expect(thread(page, "Saffron")).not.toContainText("unread");
  await page.getByRole("button", { name: "Mark as unread" }).click();
  await expect(thread(page, "Saffron")).toContainText("1 unread");
  await expect(thread(page, "Saffron")).toBeFocused();
  await expect(page.getByRole("heading", { name: "No conversation open" })).toBeVisible();
});

test("a half-typed reply waits while another conversation is open", async ({ page }) => {
  await signInAs(page, "front_desk");
  await page.goto("/clinic/messages");
  await open(page, "Hazel");
  await page.getByLabel("Reply to Chris Nakamura").fill("We have time at");
  await open(page, "Moose");
  await expect(page.getByLabel("Reply to Luis Ortega")).toHaveValue("");
  await open(page, "Hazel");
  await expect(page.getByLabel("Reply to Chris Nakamura")).toHaveValue("We have time at");
});

test("staff reply with a saved reply and photos", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic/messages");
  await open(page, "Ziggy");
  const reply = page.getByLabel("Reply to Hannah Cole");
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.getByText("Write a message or add a photo.")).toBeVisible();
  await expect(reply).toBeFocused();

  await page.getByRole("button", { name: "Use a saved reply" }).click();
  await page.getByRole("menuitem", { name: "We need a photo" }).click();
  await expect(reply).toBeFocused();
  await expect(reply).toHaveValue(/^Hi Hannah Cole, could you .* decide what Ziggy needs\.$/);

  const input = page.locator("input[type=file]");
  await input.setInputFiles([photo("paw.png"), photo("not-a-photo.png", Buffer.from("hello"))]);
  await expect(page.getByText("One of these files was left out.")).toBeVisible();
  await input.setInputFiles(["1", "2", "3", "4", "5"].map((name) => photo(`${name}.png`)));
  await expect(page.getByText("A message holds up to 5 photos.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Remove / })).toHaveCount(5);
  await page.getByRole("button", { name: "Remove paw.png" }).click();
  await expect(page.getByRole("button", { name: "Add photos" })).toBeFocused();

  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.getByText("Your reply is in the conversation.")).toBeVisible();
  await expect(reply).toHaveValue("");
  const sent = page.getByRole("article").getByRole("listitem").filter({ hasText: "Dr. Anika Patel" });
  await expect(sent).toContainText("could you send us a photo");
  await expect(sent.getByRole("img")).toHaveCount(4);
  await expect(thread(page, "Ziggy")).toContainText("Dr. Anika Patel: Hi Hannah Cole");
});

test("a reply that is too long stays in the form", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/messages");
  await open(page, "Moose");
  const reply = page.getByLabel("Reply to Luis Ortega");
  await reply.fill("a".repeat(1990));
  await expect(page.getByText("10 characters left.")).toBeVisible();
  await reply.fill("a".repeat(2001));
  await expect(page.getByText("1 character too many. A reply has at most 2,000 characters.")).toBeVisible();
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.getByText("This is too long. Shorten it.")).toBeVisible();
  await expect(reply).toHaveValue(/a{2001}/);
});

test("staff filter the inbox and hand conversations over", async ({ page }) => {
  await signInAs(page, "nurse");
  await page.goto("/clinic/messages?show=unassigned");
  await expect(list(page).getByRole("link")).toHaveCount(2);
  await open(page, "Saffron");
  await page.getByLabel("Assigned to").selectOption("Jo Lindqvist");
  // It stays in sight while it is open.
  await expect(thread(page, "Saffron")).toContainText("Jo Lindqvist");
  await page.getByLabel("Show", { exact: true }).selectOption("Assigned to me");
  await expect(list(page).getByRole("link")).toHaveCount(3);

  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/messages?show=mine");
  await expect(page.getByRole("heading", { name: "Nothing in this list" })).toBeVisible();
  await expect(async () => {
    await page.getByRole("button", { name: "Show all conversations" }).click({ timeout: 1000 });
    await expect(list(page).getByRole("link")).toHaveCount(9, { timeout: 1000 });
  }).toPass();
  await expect(page.getByLabel("Show", { exact: true })).toBeFocused();
});

test("a link to a conversation that is not there says so", async ({ page }) => {
  await signInAs(page, "vet");
  await page.goto("/clinic/messages?thread=nope");
  await expect(page.getByRole("heading", { name: "This conversation is not here" })).toBeVisible();
  await page.getByRole("link", { name: "All conversations" }).click();
  await expect(page.getByRole("heading", { name: "No conversation open" })).toBeVisible();
});

test("a phone shows the list or one conversation, with a way back", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await signInAs(page, "front_desk");
  await page.goto("/clinic/messages");
  await expect(list(page)).toBeVisible();
  await expectFitsAndIsAccessible(page, 375);
  await open(page, "Hazel");
  await expect(list(page)).toBeHidden();
  await expectFitsAndIsAccessible(page, 375);
  await page.getByRole("link", { name: "All conversations" }).click();
  await expect(thread(page, "Hazel")).toBeFocused();
  await expect(page.getByLabel("Reply to Chris Nakamura")).toBeHidden();
});

test("a clinic admin edits a saved reply, which has no subject", async ({ page }) => {
  await signInAs(page, "clinic_admin");
  await page.goto("/clinic/settings/templates");
  await page.getByRole("link", { name: /^What to bring/ }).click();
  await expect(page.getByLabel("Message")).toHaveValue(/a leash or a carrier/);
  await expect(page.getByLabel("Subject")).toHaveCount(0);
  await expect(async () => {
    await page.getByLabel("Message").fill("Hi {{owner_name}}, please bring the papers of {{pet_name}}.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/^Done\./)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(page.getByText("Hi Grace Liu, please bring the papers of Pepper.")).toBeVisible();
});
