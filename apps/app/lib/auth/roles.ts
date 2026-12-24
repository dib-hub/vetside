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
  "patients.view": ROLES,
  "patients.clinical": ["clinic_admin", "vet", "nurse"],
  "vcpr.view": ["clinic_admin", "vet", "nurse"],
  "follow-ups.view": ROLES,
  "referrals.view": ["clinic_admin", "vet", "nurse"],
  "reminders.view": ["clinic_admin", "vet", "nurse"],
  "messages.view": ROLES,
  "reports.view": ["clinic_admin"],
  "settings.view": ROLES,
  "settings.manage": ["clinic_admin"],
  "rules.view": ["clinic_admin", "vet"],
} satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof CAPABILITIES;

export function can(role: Role, capability: Capability): boolean {
  const allowed: readonly Role[] = CAPABILITIES[capability];
  return allowed.includes(role);
}
