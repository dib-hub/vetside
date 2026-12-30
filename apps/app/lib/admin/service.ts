import "server-only";
import type { z } from "zod";
import type { Locale } from "@repo/core";
import { MINUTE } from "@repo/core/owner/logic";
import { decide, lastStarted, ruleAt, type Decision } from "@repo/core/rules/engine";
import type { Region, RuleKey } from "@repo/core/rules/keys";
import { audit } from "@/lib/audit";
import type { AdminCaller } from "@/lib/auth/callers";
import { fail, ok, type Result } from "@/lib/result";
import { BREAK_GLASS_MINUTES, cleanItems, isOpen, regionCode, templateProblems, versionsOf, waitingRule } from "./logic";
import { today } from "./queries";
import { newId } from "./sample";
import { ruleSchema, type ruleForm, type testVisit } from "./schemas";
import type * as T from "./types";

// To connect the database, replace the bodies and keep the arguments and results. Rule and red-flag versions are only ever added.

const now = () => new Date().toISOString();

function log(s: AdminCaller, action: string, entity: string, entity_id: string, before: unknown, after: unknown) {
  audit(s.audit, { actor: s.admin.email, action, entity, entity_id, before, after });
}

// Clinics

export function pauseClinic(s: AdminCaller, clinicId: string, reason: string): Result {
  const clinic = s.clinics.find((c) => c.id === clinicId);
  if (!clinic || clinic.status === "suspended") return fail("changed_elsewhere");
  log(s, "clinic.pause", "clinics", clinicId, { status: clinic.status }, { status: "suspended", reason });
  Object.assign(clinic, { paused_from: clinic.status, paused_reason: reason, status: "suspended" });
  return ok();
}

/** Goes back to whatever the clinic was before, so one that was still setting up does not become active. */
export function restoreClinic(s: AdminCaller, clinicId: string, reason: string): Result {
  const clinic = s.clinics.find((c) => c.id === clinicId);
  if (!clinic || clinic.status !== "suspended") return fail("changed_elsewhere");
  const status = clinic.paused_from ?? "active";
  log(s, "clinic.restore", "clinics", clinicId, { status: "suspended" }, { status, reason });
  Object.assign(clinic, { status, paused_from: null, paused_reason: null });
  return ok();
}

// Rules

/** `replaces` is the waiting rule being changed. Without it, moving that rule to another day would leave the old day in place too. */
export function saveRule(s: AdminCaller, region: Region, key: RuleKey, form: z.output<typeof ruleForm>, baseVersion: number, replaces: string | null): Result {
  const newest = versionsOf(s.rules, region, key)[0]?.version ?? 0;
  if (newest !== baseVersion) return fail("changed_elsewhere");
  const day = today(s.admin);
  if (replaces && waitingRule(s.rules, region, key, day)?.id !== replaces) return fail("changed_elsewhere");
  const parsed = ruleSchema(key, { today: day, current: lastStarted(s.rules, region, key, day)?.effective_from ?? null }).safeParse(form);
  if (!parsed.success) return fail("invalid");
  const rule = { ...region, key, ...parsed.data, id: newId(), version: newest + 1, replaces };
  log(s, "rule.version", "rules", rule.id, ruleAt(s.rules, region, key, day), rule);
  s.rules.push(rule);
  return ok();
}

/** Takes back a change that has not started. It is saved as one more version, so the list still shows what was planned. */
export function withdrawRule(s: AdminCaller, region: Region, key: RuleKey, ruleId: string, baseVersion: number): Result {
  const newest = versionsOf(s.rules, region, key)[0]?.version ?? 0;
  const waiting = waitingRule(s.rules, region, key, today(s.admin));
  if (!waiting || waiting.id !== ruleId || newest !== baseVersion) return fail("changed_elsewhere");
  const rule = { ...waiting, id: newId(), version: newest + 1, replaces: waiting.id, withdrawn: true };
  log(s, "rule.withdraw", "rules", rule.id, waiting, rule);
  s.rules.push(rule);
  return ok();
}

/** Runs the real engine on a made-up visit. Nothing is saved. */
export function testRules(s: AdminCaller, v: z.output<typeof testVisit>): Result<{ decision: Decision; used: RuleKey[] }> {
  const decision = decide(
    {
      petRegion: v.region, licenseRegions: v.licensed ? [regionCode(v.region)] : [], vcpr: { lastInPersonAt: v.last_clinic, lastVideoAt: v.last_video },
      isNewPatient: v.is_new, requestedMode: v.requested_mode, drugClasses: v.drug_classes, at: v.at,
    },
    s.rules,
  );
  return ok({ decision, used: s.rules.filter((r) => decision.ruleIds.includes(r.id)).map((r) => r.key) });
}

// Red flags. `base` is the draft the editor started from, so nobody overwrites a newer one.

type Draft = Result<{ saved_at: string | null }>;

export function saveRedFlagDraft(s: AdminCaller, species: T.RedFlagSpecies, items: string[], base: string | null): Draft {
  const list = s.redFlags.find((l) => l.species === species);
  if (!list) return fail("not_found");
  if (list.draft_saved_at !== base) return fail("changed_elsewhere");
  const clean = cleanItems(items);
  log(s, "red_flags.save_draft", "red_flags", species, list.draft, clean);
  list.draft = clean;
  list.draft_saved_at = now();
  return ok({ saved_at: list.draft_saved_at });
}

export function discardRedFlagDraft(s: AdminCaller, species: T.RedFlagSpecies, base: string | null): Result {
  const list = s.redFlags.find((l) => l.species === species);
  if (!list) return fail("not_found");
  if (list.draft_saved_at !== base) return fail("changed_elsewhere");
  log(s, "red_flags.discard_draft", "red_flags", species, list.draft, null);
  Object.assign(list, { draft: null, draft_saved_at: null });
  return ok();
}

/** Goes live for owners at once. The vet's name is required. Only the list for every animal must have a sign in it. */
export function publishRedFlags(s: AdminCaller, species: T.RedFlagSpecies, items: string[], reviewed_by: string, baseVersion: number, base: string | null): Result {
  const list = s.redFlags.find((l) => l.species === species);
  if (!list) return fail("not_found");
  const [live] = list.versions;
  if ((live?.version ?? 0) !== baseVersion || list.draft_saved_at !== base) return fail("changed_elsewhere");
  const clean = cleanItems(items);
  if (!clean.length && species === "all") return fail("invalid");
  const version = { version: baseVersion + 1, items: clean, reviewed_by, published_at: now() };
  log(s, "red_flags.publish", "red_flags", species, live ?? null, version);
  list.versions.unshift(version);
  Object.assign(list, { draft: null, draft_saved_at: null });
  return ok();
}

// Templates

export function saveTemplate(s: AdminCaller, kind: T.TemplateKind, locale: Locale, text: { subject: string; body: string }, base: string | null): Draft {
  const { unknown, missing, broken } = templateProblems(kind, text.subject, text.body);
  if (unknown.length || missing.length || broken) return fail("invalid");
  const existing = s.templates.find((t) => t.kind === kind && t.locale === locale);
  if ((existing?.updated_at ?? null) !== base) return fail("changed_elsewhere");
  const saved = { kind, locale, ...text, updated_at: now() };
  log(s, "template.save", "templates", `${kind}/${locale}`, existing ?? null, saved);
  s.templates = [...s.templates.filter((t) => t !== existing), saved];
  return ok({ saved_at: saved.updated_at });
}

// Break-glass

export function startBreakGlass(s: AdminCaller, clinicId: string, reason: string): Result {
  if (s.breakGlass.some((b) => b.admin_email === s.admin.email && isOpen(b, Date.now()))) return fail("session_open");
  const clinic = s.clinics.find((c) => c.id === clinicId);
  if (!clinic) return fail("not_found");
  const session: T.BreakGlass = {
    id: newId(), admin_email: s.admin.email, admin_name: s.admin.name, clinic_id: clinicId, clinic_name: clinic.name, reason, started_at: now(),
    expires_at: new Date(Date.now() + BREAK_GLASS_MINUTES * MINUTE).toISOString(),
  };
  s.breakGlass.unshift(session);
  log(s, "break_glass.open", "clinics", clinicId, null, session);
  return ok();
}

/** The caller's open session, so another tab can tell that its red bar is out of date. */
export const getOpenAccess = (s: AdminCaller): Result<string | null> =>
  ok(s.breakGlass.find((b) => b.admin_email === s.admin.email && isOpen(b, Date.now()))?.id ?? null);
