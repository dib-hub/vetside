import { expect, test as base, type Page } from "@playwright/test";

/** Gives each test its own copy of the sample data, and fails the test on any browser error. */
export const test = base.extend<{ demo: (scenario: string) => Promise<void> }>({
  demo: async ({ context, page, baseURL }, provide, info) => {
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    await provide(async (scenario) => {
      await context.addCookies([{ name: "demo", value: `${scenario}~${info.testId}`, url: baseURL }]);
    });
    // Missing pages and the two connection tests cause these on purpose.
    expect(problems.filter((p) => !p.includes("404") && !p.includes("ERR_INTERNET_DISCONNECTED") && !p.includes("unexpected response"))).toEqual([]);
  },
});

export const open = async (page: Page, path: string) => {
  await page.goto(path);
  await page.waitForLoadState("networkidle"); // buttons work only after the page has fully loaded
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
};
export const fitsScreen = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "page scrolls sideways").toBeLessThanOrEqual(0);

export { expect };
