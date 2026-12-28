import type { Locale, Species } from "@repo/core";

// What the admin pages show. Field names match the spec's tables (page 3). "Not in spec" marks what the tables lack.

export type Admin = { name: string; email: string; timezone: string; now: number };

export type ClinicStatus = "onboarding" | "active" | "suspended"; // not in spec
export type Subscription = {
  status: "trialing" | "active" | "past_due" | "canceled";
  trial_end: string | null;
  current_period_end: string | null;
  past_due_since: string | null; // not in spec: starts the 14-day countdown to read-only
};

export type AdminClinic = {
  id: string;
  name: string;
  city: string;
  country: string;
  subdivision: string | null;
  status: ClinicStatus;
  paused_from: ClinicStatus | null; // not in spec: what to go back to when a pause ends
  paused_reason: string | null; // not in spec
  plan: "starter" | "growth";
  locations: number;
  subscription: Subscription;
  stripe: { status: "not_started" | "waiting" | "ready" | "restricted"; needs: string | null };
  // Counts only. Platform admins never see clinical data here.
  usage: { video_visits: number; clinic_visits: number; video_minutes: number; emails: number; ai_calls: number };
};

export type Usage = { video_minutes: number; emails_today: number; emails_month: number; ai_calls: number; ai_cost_cents: number };

export type Overview = { active_clinics: number; monthly_owners: number; visits_week: number; usage: Usage };

export type RedFlagSpecies = "all" | Species;
export type RedFlagVersion = { version: number; items: string[]; reviewed_by: string; published_at: string };
export type RedFlagList = { species: RedFlagSpecies; versions: RedFlagVersion[]; draft: string[] | null; draft_saved_at: string | null }; // drafts are not in spec

/** Every email in the spec (page 2, and the clinic invite on page 4), who gets it, and the blanks it may use. One marked with ! must be in the message. */
export const TEMPLATES = {
  magic_link: { to: "owner", blanks: ["link!"] },
  welcome: { to: "owner", blanks: ["owner_name", "link"] },
  household_invite: { to: "owner", blanks: ["owner_name", "household_name", "link!"] },
  booking_confirmed: { to: "owner", blanks: ["owner_name", "pet_name", "clinic_name", "vet_name", "visit_time", "link!"] },
  visit_24h: { to: "owner", blanks: ["owner_name", "pet_name", "clinic_name", "vet_name", "visit_time", "link!"] },
  visit_1h: { to: "owner", blanks: ["owner_name", "pet_name", "clinic_name", "vet_name", "visit_time", "link!"] },
  summary_ready: { to: "owner", blanks: ["owner_name", "pet_name", "clinic_name", "vet_name", "link!"] },
  estimate_sent: { to: "owner", blanks: ["owner_name", "pet_name", "clinic_name", "amount", "link!"] },
  follow_up: { to: "owner", blanks: ["owner_name", "pet_name", "clinic_name", "payment_plan_link", "link"] },
  reminder_due: { to: "owner", blanks: ["owner_name", "pet_name", "clinic_name", "item", "due_date", "link!"] },
  record_ready: { to: "owner", blanks: ["owner_name", "pet_name", "link!"] },
  receipt: { to: "owner", blanks: ["owner_name", "pet_name", "clinic_name", "amount", "link!"] },
  payment_failed: { to: "owner", blanks: ["owner_name", "pet_name", "clinic_name", "amount", "link!"] },
  clinic_invite: { to: "clinic", blanks: ["owner_name", "clinic_name", "link!"] },
  referral_sent: { to: "clinic", blanks: ["clinic_name", "pet_name", "link!"] },
  referral_updated: { to: "clinic", blanks: ["clinic_name", "pet_name", "status", "link!"] },
  staff_invite: { to: "clinic", blanks: ["clinic_name", "link!"] },
  vcpr_expiring: { to: "clinic", blanks: ["clinic_name", "count", "link!"] },
  daily_digest: { to: "clinic", blanks: ["clinic_name", "count", "link!"] },
  trial_ending: { to: "clinic", blanks: ["clinic_name", "due_date", "link!"] },
  invoice_failed: { to: "clinic", blanks: ["clinic_name", "amount", "link!"] },
} as const satisfies Record<string, { to: "owner" | "clinic"; blanks: string[] }>;
export type TemplateKind = keyof typeof TEMPLATES;
export const TEMPLATE_KINDS = Object.keys(TEMPLATES) as TemplateKind[];
export type Template = { kind: TemplateKind; locale: Locale; subject: string; body: string; updated_at: string };

/** Every background job and how often it runs, in minutes (spec page 6). */
export const CRON_MINUTES = { "ai-queue": 1, notify: 5, holds: 5, links: 60, nightly: 1440 } as const;
export type CronJob = keyof typeof CRON_MINUTES;
export const CRON_JOBS = Object.keys(CRON_MINUTES) as CronJob[];
export type CronRun = { last_run_at: string; duration_ms: number; ok: boolean; error: string | null };

export type WebhookFailure = { id: string; provider: "stripe" | "daily"; type: string; event_id: string; received_at: string; error: string };
/** `error` is a short status. It never holds the model's answer or anything an owner or vet wrote. */
export type AiFailure = { id: string; task: "extract_record" | "intake_summary" | "owner_summary" | "follow_up_draft"; model: string; prompt_version: string; error: string; latency_ms: number; tokens: number; at: string };
/** A job that has never run is null, so it shows up as late instead of going missing. */
export type SystemHealth = { cron: Record<CronJob, CronRun | null>; webhooks: WebhookFailure[]; ai: AiFailure[]; usage: Usage };

/** `admin_email` says whose session it is. Two admins can share a name, so `admin_name` is only for display. */
export type BreakGlass = { id: string; admin_email: string; admin_name: string; clinic_id: string; clinic_name: string; reason: string; started_at: string; expires_at: string };
