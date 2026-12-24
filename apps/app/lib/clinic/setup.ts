import type { Capability } from "@/lib/auth/roles";
import type { Clinic, ImportRun, Service, StaffMember } from "./data";
import { clinicProfileSchema } from "./setup-schemas";
import type { PlanName } from "./subscription";

// The settings list, in order.
export const SETTINGS_SECTIONS = [
  { key: "clinic-profile", capability: "settings.manage" },
  { key: "locations", capability: "settings.manage" },
  { key: "services", capability: "settings.manage" },
  { key: "staff", capability: "settings.manage" },
  { key: "payments", capability: "settings.manage" },
  { key: "er-partner", capability: "settings.manage" },
  { key: "templates", capability: "settings.manage" },
  { key: "audit-log", capability: "settings.manage" },
  { key: "imports", capability: "settings.manage" },
  { key: "rules", capability: "rules.view" },
  { key: "notifications", capability: "settings.view" },
  { key: "clinic-page", capability: "settings.manage" },
  { key: "billing", capability: "settings.manage" },
] as const satisfies readonly { key: string; capability: Capability }[];

export type SettingsKey = (typeof SETTINGS_SECTIONS)[number]["key"];

// The onboarding checklist from spec page 5. The clinic page cannot be published before the required steps are done.
export const SETUP_STEPS = [
  { key: "clinic-profile", isRequired: true },
  { key: "locations", isRequired: true },
  { key: "services", isRequired: true },
  { key: "staff", isRequired: false },
  { key: "payments", isRequired: true },
  { key: "er-partner", isRequired: true },
  { key: "imports", isRequired: false },
  { key: "rules", isRequired: true },
  { key: "publish", isRequired: false },
] as const satisfies readonly { key: string; isRequired: boolean }[];

export type SetupStepKey = (typeof SETUP_STEPS)[number]["key"];

/** The steps of a plan. Starter has no clinic page to publish. */
export const setupSteps = (plan: PlanName) => SETUP_STEPS.filter(({ key }) => key !== "publish" || plan === "growth");

/** The steps the saved data already covers. */
export function completedSteps(
  clinic: Clinic,
  services: Service[],
  staff: StaffMember[],
  imports: ImportRun[],
): SetupStepKey[] {
  const isDone: Partial<Record<SetupStepKey, boolean>> = {
    // The region decides which rules apply, so a name alone is not enough.
    "clinic-profile": clinicProfileSchema.safeParse(clinic).success,
    locations: clinic.locations.length > 0,
    services: services.length > 0,
    staff: staff.length > 1,
    payments: clinic.settings.stripeStatus === "active",
    "er-partner": clinic.settings.erPartner !== null,
    imports: imports.length > 0,
    rules: clinic.settings.rulesReviewedOn !== null,
    publish: clinic.settings.pagePublished,
  };
  return SETUP_STEPS.map(({ key }) => key).filter((key) => isDone[key]);
}

/** The saved steps plus those finished since. Saving the payment settings does not connect Stripe, so it finishes nothing. */
export function doneSteps(saved: readonly SetupStepKey[], finished: readonly SetupStepKey[]): SetupStepKey[] {
  return SETUP_STEPS.map(({ key }) => key).filter(
    (key) => saved.includes(key) || (finished.includes(key) && key !== "payments"),
  );
}

export function missingRequiredSteps(done: readonly SetupStepKey[]): SetupStepKey[] {
  return SETUP_STEPS.filter(({ key, isRequired }) => isRequired && !done.includes(key)).map(({ key }) => key);
}

/** The step to do next, or undefined when the setup is finished. */
export function nextStep(done: readonly SetupStepKey[], plan: PlanName): SetupStepKey | undefined {
  return missingRequiredSteps(done)[0] ?? setupSteps(plan).find(({ key }) => key === "publish" && !done.includes(key))?.key;
}
