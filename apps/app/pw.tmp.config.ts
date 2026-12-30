import base from "./playwright.config";
const channel = "chrome";
export default {
  ...base,
  projects: base.projects?.map((p) => ({ ...p, use: { ...p.use, channel, trace: "off" as const } })),
  webServer: { command: "pnpm start -p 3100", url: "http://localhost:3100/manifest.webmanifest", reuseExistingServer: false },
};
