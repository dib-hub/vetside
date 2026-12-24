import type { Subscription } from "./data";
import { addDays } from "./dates";

export const PLANS = ["starter", "growth"] as const;
export type PlanName = (typeof PLANS)[number];

/** The screens that only Growth has. */
export const GROWTH_SCREENS = ["follow-ups", "referrals", "clinic-page", "reports"] as const;
export type GrowthScreen = (typeof GROWTH_SCREENS)[number];

/** The states the demo can show. The first one is the default. */
export const DEMO_PLANS = ["growth_trial", "growth_paid", "starter", "past_due_5", "past_due_20"] as const;
export type DemoPlan = (typeof DEMO_PLANS)[number];

const READ_ONLY_AFTER_DAYS = 14;

/** The first day the console is read only, or null when no payment is open and the plan goes on. */
export function readOnlyFrom({ status, pastDueSince, currentPeriodEnd }: Subscription): string | null {
  if (status === "canceled") return currentPeriodEnd;
  return pastDueSince && addDays(pastDueSince, READ_ONLY_AFTER_DAYS);
}

export function isReadOnlyOn(subscription: Subscription, today: string): boolean {
  const from = readOnlyFrom(subscription);
  return from !== null && from <= today;
}
