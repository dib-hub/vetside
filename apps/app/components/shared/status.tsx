import type { ReactNode } from "react";
import { cn } from "cn";
import { Check, CircleAlert, CircleDashed, Clock, Minus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type messages from "@/messages/en-US.json";

// Every status colour in the product. A status always looks the same, in every area.
const tones = {
  good: { box: "text-primary", icon: Check },
  soon: { box: "text-warning-foreground", icon: Clock },
  bad: { box: "text-destructive", icon: CircleAlert },
  open: { box: "text-foreground", icon: CircleDashed },
  off: { box: "text-muted-foreground", icon: Minus },
  stopped: { box: "text-muted-foreground", icon: X },
};
type Tone = keyof typeof tones;
export type StatusKey = keyof (typeof messages)["shared"]["status"];

const toneOf: Record<StatusKey, Tone> = {
  // Reminders and pets
  overdue: "bad", due_soon: "soon", up_to_date: "good", done: "good",
  // Records
  processing: "open", review: "soon", failed: "bad",
  // Visits
  pending_payment: "soon", card_needed: "soon", booked: "good", checked_in: "good", in_progress: "good", completed: "good", cancelled: "stopped", no_show: "bad", expired: "stopped",
  // Estimates and payments
  sent: "open", accepted: "good", declined: "stopped", paid: "good", unpaid: "soon", refunded: "off",
  // Links and invites
  active: "good", revoked: "stopped", pending: "open",
  // Clinics, billing and Stripe
  onboarding: "open", suspended: "stopped", trialing: "open", past_due: "soon", read_only: "bad", canceled: "stopped", not_started: "off", waiting: "soon", ready: "good", restricted: "bad",
  // Legal rules
  current: "good", stale: "bad", missing: "off", inherited: "open", scheduled: "open", no_source: "soon",
  // Background jobs
  ok: "good", late: "soon",
  // Red flags and emails
  published: "good", written: "good", not_written: "off",
  // Break-glass
  open_now: "bad", timed_out: "off",
};

/** An icon and a word in one colour, never a pill. Colour is never the only signal. */
export function Status({ value, className }: { value: StatusKey; className?: string }): ReactNode {
  const t = useTranslations("shared.status");
  const { box, icon: Icon } = tones[toneOf[value]];
  return (
    <span className={cn("inline-flex w-fit shrink-0 items-center gap-1 text-sm font-semibold whitespace-nowrap", box, className)}>
      <Icon aria-hidden className="size-4" strokeWidth={1.5} />
      {t(value)}
    </span>
  );
}
