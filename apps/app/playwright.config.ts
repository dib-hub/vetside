import { defineConfig } from "@playwright/test";

const url = "http://localhost:3001";

// Runs against the production build: `pnpm build` first.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  use: { baseURL: url, viewport: { width: 1280, height: 800 } },
  webServer: { command: "pnpm start -p 3001", url, reuseExistingServer: !process.env.CI },
});
