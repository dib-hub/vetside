import { GROWTH_SCREENS, type PlanName } from "@/lib/clinic/subscription";

export const ROLES = ["clinic_admin", "vet", "nurse", "front_desk"] as const;
export type Role = (typeof ROLES)[number];

// The access table in docs/clinic-plan.md. Screens ask for a capability and never compare role names.
const CAPABILITIES = {
  "today.view": ROLES,
  "calendar.view": ROLES,
  "calendar.manage": ["clinic_admin", "front_desk"],
  "calendar.own_time_off": ["vet"],
  "intake.view": ["clinic_admin", "vet", "nurse"],
  "intake.approve": ["vet", "nurse"],
  "owner_summaries.approve": ["vet"],
  "visits.view": ROLES,
  "visits.check_in": ["vet", "nurse", "front_desk"],
  "visits.no_show": ["vet"],
  "visits.write": ["vet", "nurse"],
  "visits.run": ["vet"],
  "payments.manage": ["clinic_admin", "front_desk"],
  "estimates.view": ROLES,
  "estimates.write": ["vet", "nurse"],
  "estimates.send": ["vet"],
  "patients.view": ROLES,
  "patients.clinical": ["clinic_admin", "vet", "nurse"],
  "vcpr.view": ["clinic_admin", "vet", "nurse"],
  "vcpr.remind": ["vet", "nurse"],
  "follow-ups.view": ROLES,
  "follow-ups.manage": ROLES,
  "referrals.view": ["clinic_admin", "vet", "nurse"],
  "referrals.manage": ["vet", "nurse"],
  "reminders.view": ["clinic_admin", "vet", "nurse"],
  "reminders.draft": ["clinic_admin", "vet", "nurse"],
  "reminders.approve": ["vet"],
  "messages.view": ROLES,
  "messages.send": ROLES,
  "reports.view": ["clinic_admin"],
  "settings.view": ROLES,
  "settings.manage": ["clinic_admin"],
  "rules.view": ["clinic_admin", "vet"],
  "billing.manage": ["clinic_admin"],
} satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof CAPABILITIES;

/** Whether a role may open a screen or see a part of it. */
export function mayOpen(role: Role, capability: Capability): boolean {
  const allowed: readonly Role[] = CAPABILITIES[capability];
  return allowed.includes(role);
}

/** What still works when the console is read only, because a payment for the plan is long past due. */
const isReading = (capability: Capability) =>
  capability.endsWith(".view") || capability === "patients.clinical" || capability === "billing.manage";

const needsGrowth = (capability: Capability) => GROWTH_SCREENS.some((screen) => capability.startsWith(`${screen}.`));

/** Whether this person may do something now, on the clinic's plan. */
export function can(
  { role, isReadOnly = false, plan = "growth" }: { role: Role; isReadOnly?: boolean; plan?: PlanName },
  capability: Capability,
): boolean {
  return (
    mayOpen(role, capability) && (!isReadOnly || isReading(capability)) && (plan === "growth" || !needsGrowth(capability))
  );
}
