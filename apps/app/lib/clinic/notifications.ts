import type { Capability } from "@/lib/auth/roles";

export const CHANNELS = ["in_app", "email", "push"] as const;
export type Channel = (typeof CHANNELS)[number];

export const NOTIFICATION_KINDS = [
  "message",
  "visit_booked",
  "visit_cancelled",
  "intake_ready",
  "follow_up_due",
  "referral_update",
  "vcpr_expiring",
  "protocol_waiting",
  "trial_ending",
  "payment_failed",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

type Rule = {
  /** What someone needs to open the item, and so to hear about it at all. */
  capability: Capability;
  href: (itemId: string) => string;
  /** The channels it uses until a person chooses otherwise. */
  channels: readonly Channel[];
};

export const NOTIFICATION_RULES: Record<NotificationKind, Rule> = {
  message: { capability: "messages.view", href: (id) => `/clinic/messages?thread=${id}`, channels: ["in_app", "push"] },
  visit_booked: { capability: "visits.view", href: (id) => `/clinic/visits/${id}`, channels: ["in_app"] },
  visit_cancelled: { capability: "visits.view", href: (id) => `/clinic/visits/${id}`, channels: ["in_app", "push"] },
  intake_ready: { capability: "intake.view", href: (id) => `/clinic/intake/${id}`, channels: ["in_app"] },
  follow_up_due: { capability: "follow-ups.view", href: (id) => `/clinic/follow-ups#follow-up-${id}`, channels: ["in_app"] },
  referral_update: { capability: "referrals.view", href: (id) => `/clinic/referrals/${id}`, channels: ["in_app", "email"] },
  vcpr_expiring: { capability: "vcpr.view", href: () => "/clinic/vcpr", channels: ["in_app", "email"] },
  protocol_waiting: { capability: "reminders.approve", href: (id) => `/clinic/reminders/${id}`, channels: ["in_app", "email"] },
  trial_ending: { capability: "billing.manage", href: () => "/clinic/settings/billing", channels: ["in_app", "email"] },
  payment_failed: { capability: "billing.manage", href: () => "/clinic/settings/billing", channels: ["in_app", "email"] },
};
