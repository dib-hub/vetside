import type { Status } from "@repo/core";
import { TriangleAlertIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "good" | "active" | "attention" | "danger";

const TONE_CLASS: Record<Tone, string> = {
  neutral: "bg-muted text-foreground",
  good: "bg-secondary text-secondary-foreground",
  active: "bg-primary text-primary-foreground",
  attention: "bg-warning text-warning-foreground",
  danger: "border border-destructive text-destructive",
};

// The one place a status gets its colour. Add the other status lists here when their screens are built.
export const VISIT_TONE: Record<Status<"visit">, Tone> = {
  pending_payment: "attention",
  booked: "neutral",
  checked_in: "attention",
  in_progress: "active",
  completed: "good",
  cancelled: "neutral",
  no_show: "danger",
  expired: "neutral",
};

export const INTAKE_TONE: Record<Status<"intake">, Tone> = {
  not_started: "neutral",
  submitted: "neutral",
  summary_ready: "attention",
  approved: "good",
  needs_info: "neutral",
};

export const OWNER_SUMMARY_TONE: Record<Status<"ownerSummary">, Tone> = {
  draft: "attention",
  approved: "attention",
  sent: "good",
};

export const VCPR_TONE: Record<Status<"vcpr">, Tone> = {
  none: "neutral",
  valid: "good",
  expiring: "attention",
  expired: "danger",
};

export const LICENSE_TONE = { valid: "good", expiring: "attention", expired: "danger" } as const satisfies Record<string, Tone>;

export const STRIPE_TONE = { not_connected: "attention", pending: "attention", active: "good" } as const satisfies Record<
  string,
  Tone
>;

export function StatusBadge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span
      className={cn("inline-flex w-fit items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-medium", TONE_CLASS[tone])}
    >
      {tone === "danger" && <TriangleAlertIcon aria-hidden strokeWidth={1.5} className="size-3.5 shrink-0" />}
      {children}
    </span>
  );
}
