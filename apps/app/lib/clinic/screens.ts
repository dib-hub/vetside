import type { Capability } from "@/lib/auth/roles";

// Sidebar order. `phase` is where docs/clinic-plan.md builds the screen; remove it when the screen exists.
export const SCREENS = [
  { key: "today", href: "/clinic", capability: "today.view" },
  { key: "calendar", href: "/clinic/calendar", capability: "calendar.view", phase: 4 },
  { key: "intake", href: "/clinic/intake", capability: "intake.view", phase: 5 },
  { key: "patients", href: "/clinic/patients", capability: "patients.view", phase: 3 },
  { key: "vcpr", href: "/clinic/vcpr", capability: "vcpr.view", phase: 7 },
  { key: "follow-ups", href: "/clinic/follow-ups", capability: "follow-ups.view", phase: 7 },
  { key: "referrals", href: "/clinic/referrals", capability: "referrals.view", phase: 7 },
  { key: "reminders", href: "/clinic/reminders", capability: "reminders.view", phase: 8 },
  { key: "messages", href: "/clinic/messages", capability: "messages.view", phase: 8 },
  { key: "reports", href: "/clinic/reports", capability: "reports.view", phase: 9 },
  { key: "settings", href: "/clinic/settings", capability: "settings.view", phase: 2 },
] as const satisfies readonly { key: string; href: string; capability: Capability; phase?: number }[];

export type ScreenKey = (typeof SCREENS)[number]["key"];
