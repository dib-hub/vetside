import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:3001";

// Runs against the production build: `pnpm build` first.
export default defineConfig({
  fullyParallel: true,
  workers: 4,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL: url, trace: "retain-on-failure" },
  projects: [
    { name: "clinic", testDir: "tests/e2e", use: { viewport: { width: 1280, height: 800 } } },
    { name: "owner-admin", testDir: "e2e", use: { viewport: { width: 375, height: 812 } } },
  ],
  webServer: { command: "pnpm start -p 3001", url: `${url}/manifest.webmanifest`, reuseExistingServer: !process.env.CI },
});
