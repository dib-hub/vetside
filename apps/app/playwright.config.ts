import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3100";

// The owner app and admin are tested phone first, the clinic console on a desktop screen.
export default defineConfig({
  fullyParallel: true,
  workers: 4,
  reporter: "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "owner-admin", testDir: "e2e", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 } } },
    { name: "clinic", testDir: "tests/e2e", use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: { command: "pnpm build && pnpm start -p 3100", url: `${baseURL}/manifest.webmanifest`, reuseExistingServer: !process.env.CI, timeout: 180_000 },
});
