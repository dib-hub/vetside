import AxeBuilder from "@axe-core/playwright";
import { CLINIC, sampleId } from "@/lib/sample-ids";
import { expect, fitsScreen, open, test } from "./demo";

const pages: Record<string, string[]> = {
  full: [
    "/admin", "/admin/clinics", `/admin/clinics/${CLINIC.mission}`, `/admin/clinics/${sampleId(15)}`, `/admin/clinics/${sampleId(14)}`, `/admin/clinics/${sampleId(16)}`, "/admin/clinics/nope",
    "/admin/rules", "/admin/rules?region=US-CA", "/admin/rules?region=US-UT", "/admin/rules?region=FR", "/admin/rules?region=US-TX", "/admin/rules?view=test",
    "/admin/red-flags", "/admin/red-flags?species=cat", "/admin/red-flags?species=rabbit", "/admin/red-flags?species=bird", "/admin/templates", "/admin/templates?kind=booking_confirmed", "/admin/templates?kind=receipt&language=fr-CA",
    "/admin/system", "/admin/break-glass",
  ],
  empty: ["/admin", "/admin/clinics", "/admin/red-flags", "/admin/system", "/admin/break-glass"],
};

for (const [scenario, paths] of Object.entries(pages))
  for (const path of paths)
    test(`admin ${scenario} ${path}`, async ({ page, demo }) => {
      await demo(scenario);
      await open(page, path);
      for (const width of [375, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await fitsScreen(page);
      }
      for (const [mode, width] of [["light", 1280], ["dark", 1280], ["light", 375]] as const) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate((dark) => document.documentElement.classList.toggle("dark", dark), mode === "dark");
        const { violations } = await new AxeBuilder({ page }).analyze();
        const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(serious.map((v) => `${mode} ${width} ${v.id}: ${v.nodes.map((n) => n.html.slice(0, 140)).join(" | ")}`)).toEqual([]);
      }
    });
