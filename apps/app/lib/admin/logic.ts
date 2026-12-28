import { DAY, MINUTE } from "@repo/core/owner/logic";
import { isStale, notReplaced } from "@repo/core/rules/engine";
import type { Region, Rule, RuleKey } from "@repo/core/rules/keys";
import { CRON_JOBS, CRON_MINUTES, TEMPLATES, type AdminClinic, type BreakGlass, type CronJob, type CronRun, type SystemHealth, type TemplateKind } from "./types";

// Free limits from the spec (page 5).
export const LIMITS = { video_minutes: 10_000, emails_day: 100, emails_month: 3_000 };
export const READ_ONLY_AFTER_DAYS = 14;
export const BREAK_GLASS_MINUTES = 60;

export type Level = "ok" | "near" | "over";
export const level = (used: number, limit: number): Level => (used >= limit ? "over" : used >= limit * 0.8 ? "near" : "ok");

/** When an unpaid clinic's console turns read-only. */
export const readOnlyFrom = (pastDueSince: string) => new Date(Date.parse(pastDueSince) + READ_ONLY_AFTER_DAYS * DAY).toISOString();

export type BillingState = AdminClinic["subscription"]["status"] | "read_only";
export function billingState({ status, past_due_since }: AdminClinic["subscription"], now: number): BillingState {
  return status === "past_due" && past_due_since && now >= Date.parse(readOnlyFrom(past_due_since)) ? "read_only" : status;
}

/** A job is late when it never ran, or missed its turn by more than 5 minutes, or 10% of its interval if that is longer. */
export function cronState(job: CronJob, run: CronRun | null, now: number): "ok" | "late" | "failed" {
  if (!run) return "late";
  if (!run.ok) return "failed";
  const every = CRON_MINUTES[job];
  return now - Date.parse(run.last_run_at) > (every + Math.max(5, every / 10)) * MINUTE ? "late" : "ok";
}

/** The same runs, `ms` later. */
export function moveRuns(cron: SystemHealth["cron"], ms: number) {
  const moved = structuredClone(cron);
  for (const job of CRON_JOBS) {
    const run = moved[job];
    if (run) run.last_run_at = new Date(Date.parse(run.last_run_at) + ms).toISOString();
  }
  return moved;
}

export const isOpen = (s: Pick<BreakGlass, "expires_at">, now: number) => Date.parse(s.expires_at) > now;

/** How trustworthy a rule is today. */
export const ruleState = (rule: Pick<Rule, "checked_on"> | null, today: string) => (!rule ? "missing" : isStale(rule, today) ? "stale" : "current");

export const regionCode = ({ country, subdivision }: Region) => subdivision ?? country;
export const toRegion = (code: string): Region => ({ country: code.split("-")[0] ?? "", subdivision: code.includes("-") ? code : null });

/** Every version saved for exactly this place, newest first. */
export const versionsOf = (rules: Rule[], region: Region, key: RuleKey) =>
  rules.filter((r) => r.country === region.country && r.subdivision === region.subdivision && r.key === key).sort((a, b) => b.version - a.version);

/** The next change that will really happen. */
export const waitingRule = (rules: Rule[], region: Region, key: RuleKey, today: string): Rule | null =>
  notReplaced(versionsOf(rules, region, key)).filter((r) => r.effective_from > today).sort((a, b) => a.effective_from.localeCompare(b.effective_from))[0] ?? null;

export const blanksFor = (kind: TemplateKind) => TEMPLATES[kind].blanks.map((b) => b.replace("!", ""));

const BLANK = /\{\{\s*(\w+)\s*\}\}/g;

/** Puts the given values in. Blanks without a value stay as they are. */
export const fillBlanks = (text: string, values: Record<string, string>) => text.replace(BLANK, (blank, name) => values[name] ?? blank);

/** Blanks look like {{pet_name}}. Finds ones this email cannot fill, ones it must have, and half-typed brackets. */
export function templateProblems(kind: TemplateKind, subject: string, body: string) {
  const text = `${subject}\n${body}`;
  const found = (t: string) => [...t.matchAll(BLANK)].map((m) => m[1]);
  const allowed = blanksFor(kind);
  return {
    unknown: [...new Set(found(text).filter((b) => !allowed.includes(b)))],
    missing: TEMPLATES[kind].blanks.filter((b) => b.endsWith("!")).map((b) => b.slice(0, -1)).filter((b) => !found(body).includes(b)),
    broken: /[{}]/.test(text.replace(BLANK, "")),
  };
}

/** Trims, drops empty lines and repeats. */
export const cleanItems = (items: string[]) => {
  const seen = new Set<string>();
  return items.map((i) => i.trim()).filter((i) => i && !seen.has(i.toLowerCase()) && seen.add(i.toLowerCase()));
};

export const changes = (before: string[], after: string[]) => ({ added: after.filter((i) => !before.includes(i)), removed: before.filter((i) => !after.includes(i)) });
