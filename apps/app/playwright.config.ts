import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3100";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 4,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL, viewport: { width: 375, height: 812 }, trace: "retain-on-failure" },
  webServer: { command: "pnpm build && pnpm start -p 3100", url: `${baseURL}/manifest.webmanifest`, reuseExistingServer: !process.env.CI, timeout: 180_000 },
});
