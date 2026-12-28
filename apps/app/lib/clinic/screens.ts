import type { Capability } from "@/lib/auth/roles";

// Sidebar order.
export const SCREENS = [
  { key: "today", href: "/clinic", capability: "today.view" },
  { key: "calendar", href: "/clinic/calendar", capability: "calendar.view" },
  { key: "intake", href: "/clinic/intake", capability: "intake.view" },
  { key: "patients", href: "/clinic/patients", capability: "patients.view" },
  { key: "vcpr", href: "/clinic/vcpr", capability: "vcpr.view" },
  { key: "follow-ups", href: "/clinic/follow-ups", capability: "follow-ups.view" },
  { key: "referrals", href: "/clinic/referrals", capability: "referrals.view" },
  { key: "reminders", href: "/clinic/reminders", capability: "reminders.view" },
  { key: "messages", href: "/clinic/messages", capability: "messages.view" },
  { key: "reports", href: "/clinic/reports", capability: "reports.view" },
  { key: "settings", href: "/clinic/settings", capability: "settings.view" },
] as const satisfies readonly { key: string; href: string; capability: Capability }[];

export type ScreenKey = (typeof SCREENS)[number]["key"];
