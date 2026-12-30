import AxeBuilder from "@axe-core/playwright";
import { ESTIMATE, PET, THREAD, VISIT } from "@/lib/sample-ids";
import { expect, fitsScreen, open, test } from "./demo";

const pages: Record<string, string[]> = {
  full: [
    "/app", "/app/more", "/app/pets", "/app/pets/new", `/app/pets/${PET.olive}`, `/app/pets/${PET.olive}?tab=timeline`, `/app/pets/${PET.olive}?tab=records`, `/app/pets/${PET.olive}?tab=care`,
    `/app/pets/${PET.olive}?tab=plans`, `/app/pets/${PET.biscuit}`, `/app/pets/${PET.olive}/records/new`, "/app/check", `/app/check?pet=${PET.juniper}`, "/app/book", `/app/book?pet=${PET.juniper}&mode=video`,
    "/app/visits", `/app/visits/${VISIT.today}`, `/app/visits/${VISIT.nextWeek}`, `/app/visits/${VISIT.completed}`, `/app/visits/${VISIT.cancelled}`, `/app/visits/${VISIT.unpaid}`, `/app/visits/${VISIT.today}/room`, `/app/estimates/${ESTIMATE}`, "/app/reminders",
    "/app/messages", `/app/messages?thread=${THREAD.today}`, "/app/notifications", "/app/payments", "/app/share", "/app/household", "/app/settings", "/app/visits/nope",
  ],
  empty: ["/app", "/app/pets", "/app/check", "/app/book", "/app/visits", "/app/reminders", "/app/messages", "/app/notifications", "/app/payments", "/app/share"],
  "no-clinic": ["/app", `/app/pets/${PET.olive}`, "/app/book", "/app/settings"],
  new: ["/app/onboarding"],
  owes: ["/app", "/app/payments", "/app/notifications", `/app/visits/${VISIT.owed}`, `/app/visits/${VISIT.nextWeek}`, `/app/visits/${VISIT.held}`],
  sitter: ["/app"],
};

for (const [scenario, paths] of Object.entries(pages))
  for (const path of paths)
    test(`${scenario} ${path}`, async ({ page, demo }) => {
      await demo(scenario);
      await open(page, path);
      for (const width of [375, 768, 1100, 1728]) {
        await page.setViewportSize({ width, height: 900 });
        await fitsScreen(page);
      }
      for (const [mode, width] of [["light", 1728], ["light", 375], ["dark", 375]] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate((dark) => document.documentElement.classList.toggle("dark", dark), mode === "dark");
        const { violations } = await new AxeBuilder({ page }).analyze();
        const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(serious.map((v) => `${mode} ${width} ${v.id}: ${v.nodes.map((n) => n.html.slice(0, 140)).join(" | ")}`)).toEqual([]);
      }
    });
