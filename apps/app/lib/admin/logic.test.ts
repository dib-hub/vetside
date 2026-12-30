import { describe, expect, test } from "vitest";
import { DAY, MINUTE } from "@repo/core/owner/logic";
import { ruleAt } from "@repo/core/rules/engine";
import type { Rule, RuleKey } from "@repo/core/rules/keys";
import * as l from "./logic";
import { reason, region, ruleSchema } from "./schemas";
import { TEMPLATE_KINDS, type CronJob, type CronRun } from "./types";

const now = Date.parse("2026-12-24T18:00:00Z");
const today = "2026-12-24";
const ago = (ms: number) => new Date(now - ms).toISOString();

test("limits warn at 80% and stop at 100%", () => {
  expect([79, 80, 99, 100, 140].map((n) => l.level(n, 100))).toEqual(["ok", "near", "near", "over", "over"]);
});

test("an unpaid clinic turns read-only after 14 days, not before", () => {
  const state = (ms: number) => l.billingState({ status: "past_due", trial_end: null, current_period_end: null, past_due_since: ago(ms) }, now);
  expect(state(14 * DAY - 1000)).toBe("past_due");
  expect(state(14 * DAY)).toBe("read_only");
  expect(l.billingState({ status: "active", trial_end: null, current_period_end: null, past_due_since: ago(90 * DAY) }, now)).toBe("active");
});

test.each<[string, CronJob, CronRun | null, string]>([
  ["every minute, 6 minutes ago", "ai-queue", { last_run_at: ago(6 * MINUTE), duration_ms: 1, ok: true, error: null }, "ok"],
  ["every minute, just over 6 minutes ago", "ai-queue", { last_run_at: ago(6 * MINUTE + 1), duration_ms: 1, ok: true, error: null }, "late"],
  ["hourly, 66 minutes ago", "links", { last_run_at: ago(66 * MINUTE), duration_ms: 1, ok: true, error: null }, "ok"],
  ["nightly, 26 hours ago", "nightly", { last_run_at: ago(26 * 60 * MINUTE), duration_ms: 1, ok: true, error: null }, "ok"],
  ["nightly, 27 hours ago", "nightly", { last_run_at: ago(27 * 60 * MINUTE), duration_ms: 1, ok: true, error: null }, "late"],
  ["failed a moment ago", "notify", { last_run_at: ago(1000), duration_ms: 1, ok: false, error: "x" }, "failed"],
  ["never ran", "holds", null, "late"],
])("background job %s", (_, job, run, state) => expect(l.cronState(job, run, now)).toBe(state));

test("moved runs keep their age, so a healthy job stays healthy", () => {
  const run = (ms: number): CronRun => ({ last_run_at: ago(ms), duration_ms: 1, ok: true, error: null });
  const cron = { "ai-queue": run(40_000), notify: null, holds: run(3 * MINUTE), links: run(95 * MINUTE), nightly: run(0) };
  const later = now + 5 * DAY;
  const states = (at: typeof cron | ReturnType<typeof l.moveRuns>) => [at["ai-queue"], at.holds].map((r, i) => l.cronState(i ? "holds" : "ai-queue", r, later));
  expect(states(cron)).toEqual(["late", "late"]);
  const moved = l.moveRuns(cron, 5 * DAY);
  expect(states(moved)).toEqual(["ok", "ok"]);
  expect(l.cronState("links", moved.links, later)).toBe("late");
  expect(moved.notify).toBe(null);
});

test("break-glass access closes by itself", () => {
  expect(l.isOpen({ expires_at: ago(-1000) }, now)).toBe(true);
  expect(l.isOpen({ expires_at: ago(0) }, now)).toBe(false);
});

describe("rules", () => {
  const rule = (version: number, effective_from: string, change: Partial<Rule> = {}): Rule => ({ id: String(version), country: "US", subdivision: "US-CA", key: "rx_max_refills", value: version, effective_from, effective_to: null, source_url: null, checked_on: "2026-12-01", version, replaces: null, ...change });
  const california = l.toRegion("US-CA");
  const waiting = (rules: Rule[]) => l.waitingRule(rules, california, "rx_max_refills", today)?.version ?? null;

  test("go out of date after 90 days without a check", () => {
    expect(l.ruleState(null, today)).toBe("missing");
    expect(["2026-12-24", "2026-09-25", "2026-09-24", ""].map((checked_on) => l.ruleState({ checked_on }, today))).toEqual(["current", "current", "stale", "stale"]);
  });
  test("the page promises the next change that will really happen", () => {
    expect(waiting([rule(1, "2026-01-01")])).toBe(null);
    expect(waiting([rule(1, "2026-01-01"), rule(2, "2027-02-01"), rule(3, "2027-06-01")])).toBe(2);
    expect(waiting([rule(2, "2027-02-01"), rule(3, "2027-02-01")])).toBe(3);
    const edited = [rule(1, "2026-01-01"), rule(2, "2027-02-01"), rule(3, today)];
    expect(waiting(edited)).toBe(2);
    expect(ruleAt(edited, california, "rx_max_refills", "2027-02-01")?.version).toBe(2);
  });
  test("a waiting change that was moved shows only its new day", () => {
    const moved = [rule(1, "2026-01-01"), rule(2, "2027-02-01"), rule(3, "2027-03-01", { replaces: "2" })];
    expect(waiting(moved)).toBe(3);
    // Version 2 was corrected on the same day before that day was moved.
    expect(waiting([rule(1, "2026-01-01"), rule(2, "2027-02-01"), rule(3, "2027-02-01"), rule(4, "2027-03-01", { replaces: "3" })])).toBe(4);
    expect(["2027-02-01", "2027-03-01"].map((at) => ruleAt(moved, california, "rx_max_refills", at)?.version)).toEqual([1, 3]);
  });
  test("only real places can have rules", () => {
    expect(["US", "US-CA", "USA", "GBR", ""].map((code) => region.safeParse(l.toRegion(code)).success)).toEqual([true, true, false, false, false]);
    const ok = (country: string, subdivision: string | null) => region.safeParse({ country, subdivision }).success;
    expect([ok("GB", null), ok("GB", "GB-SCT"), ok("FR", null), ok("UK", null), ok("US", "CA-ON"), ok("FR", "FR-IDF")]).toEqual([true, true, true, false, false, false]);
  });
});

describe("email templates", () => {
  test("catch unknown, missing and half-typed blanks", () => {
    expect(l.templateProblems("booking_confirmed", "Booked: {{pet_name}}", "See {{ link }}")).toEqual({ unknown: [], missing: [], broken: false });
    expect(l.templateProblems("booking_confirmed", "Hi", "{{owner}} {{amount}}")).toEqual({ unknown: ["owner", "amount"], missing: ["link"], broken: false });
    expect(l.templateProblems("booking_confirmed", "Hi {{pet_name}", "{{link}}").broken).toBe(true);
    expect(l.templateProblems("magic_link", "{{link}}", "no link in the body").missing).toEqual(["link"]);
  });
  test("fill in what is known and keep the other blanks", () => {
    expect(l.fillBlanks("{{owner_name}} to {{ clinic_name }}: {{link}}", { owner_name: "Maya", clinic_name: "Harbor" })).toBe("Maya to Harbor: {{link}}");
  });
  test("there is one for every email in the spec", () => expect(TEMPLATE_KINDS).toHaveLength(21));
});

test("red-flag lists drop blanks and repeats, and show what changed", () => {
  expect(l.cleanItems([" Seizure ", "", "seizure", "Eye injury"])).toEqual(["Seizure", "Eye injury"]);
  expect(l.changes(["a", "b"], ["b", "c"])).toEqual({ added: ["c"], removed: ["a"] });
});

describe("rule form", () => {
  const form = { yes: "yes", number: "", in_person_months: "", video_months: "", classes: [] as string[], effective_from: "2027-01-01", effective_to: "", source_url: "https://law.example.gov/x", checked_on: today };
  const parse = (key: RuleKey, change: object, current: string | null = null) => ruleSchema(key, { today, current }).safeParse({ ...form, ...change });
  test("reads each kind of answer", () => {
    const value = (key: RuleKey, change: object) => parse(key, change).data?.value;
    expect(value("remote_rx_allowed", { yes: "no" })).toBe(false);
    expect(value("rx_max_refills", { number: "0" })).toBe(0);
    expect(value("vcpr_validity", { in_person_months: "12", video_months: "6" })).toEqual({ in_person_months: 12, video_months: 6 });
    expect(value("in_person_drug_classes", { classes: ["controlled"] })).toEqual(["controlled"]);
    expect(value("in_person_drug_classes", {})).toEqual([]);
  });
  test.each<[string, RuleKey, object, string[]]>([
    ["no answer", "remote_rx_allowed", { yes: "" }, ["yes"]],
    ["a negative number", "rx_max_refills", { number: "-1" }, ["number"]],
    ["half a validity", "vcpr_validity", { in_person_months: "12" }, ["video_months"]],
    ["a medicine no plan would match", "in_person_drug_classes", { classes: ["antibiotics"] }, ["classes"]],
    ["http instead of https", "remote_rx_allowed", { source_url: "http://example.com" }, ["source_url"]],
    ["a script link", "remote_rx_allowed", { source_url: "javascript:alert(1)" }, ["source_url"]],
    ["checked tomorrow", "remote_rx_allowed", { checked_on: "2026-12-25" }, ["checked_on"]],
    ["ends on the day it starts", "remote_rx_allowed", { effective_to: "2027-01-01" }, ["effective_to"]],
    ["a date that does not exist", "remote_rx_allowed", { effective_from: "2027-02-30" }, ["effective_from"]],
    ["everything wrong at once", "remote_rx_allowed", { yes: "", source_url: "x", checked_on: "" }, ["yes", "source_url", "checked_on"]],
  ])("rejects %s", (_, key, change, expected) => expect([...new Set(parse(key, change).error?.issues.map((i) => i.path[0]))]).toEqual(expected));
  test("a start before the rule in force would do nothing, so it is refused", () => {
    expect(parse("remote_rx_allowed", { effective_from: "2026-05-31" }, "2026-06-01").success).toBe(false);
    expect(parse("remote_rx_allowed", { effective_from: "2026-06-01" }, "2026-06-01").success).toBe(true);
  });
});

test("reasons need some substance", () => {
  expect(reason.safeParse("because   ").success).toBe(false);
  expect(reason.safeParse("Owner asked us to fix a wrong weight").success).toBe(true);
});
