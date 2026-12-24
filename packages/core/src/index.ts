// Status models from the build spec (page 3). Database check constraints must list the same values.
export const STATUS = {
  visit: ["pending_payment", "booked", "checked_in", "in_progress", "completed", "cancelled", "no_show", "expired"],
  record: ["processing", "review", "done", "failed"],
  intake: ["not_started", "submitted", "summary_ready", "approved", "needs_info"],
  ownerSummary: ["draft", "approved", "sent"],
  estimate: ["draft", "sent", "accepted", "declined", "expired"],
  followUp: ["new", "contacted", "booked", "closed_won", "closed_lost"],
  referral: ["sent", "received", "appointment_set", "report_back", "closed"],
  vcpr: ["none", "valid", "expiring", "expired"],
  payment: ["pending", "paid", "failed"],
  /** The names Stripe uses. */
  subscription: ["trialing", "active", "past_due", "canceled"],
  protocol: ["draft", "active", "paused"],
  reminder: ["queued", "sent", "skipped"],
} as const;

export type Status<K extends keyof typeof STATUS> = (typeof STATUS)[K][number];
