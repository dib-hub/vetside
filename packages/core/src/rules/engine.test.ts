import { describe, expect, test } from "vitest";
import { addMonths, decide, findRule, isStale, lastStarted, type Input } from "./engine";
import type { Rule, RuleKey, RuleValue } from "./keys";
import { seedRules } from "./seed";

const seed = seedRules("2026-12-22");
const region = (code: string) => ({ country: code.slice(0, 2), subdivision: code.includes("-") ? code : null });
const ask = (code: string, change: Partial<Input> = {}): Input => ({
  petRegion: region(code), licenseRegions: [code], vcpr: { lastInPersonAt: null, lastVideoAt: null }, isNewPatient: false, at: "2027-01-10", ...change,
});
let n = 0;
const row = (code: string, key: RuleKey, value: RuleValue, change: Partial<Rule> = {}): Rule => ({
  id: `t${n++}`, ...region(code), key, value, effective_from: "2020-01-01", effective_to: null, source_url: null, checked_on: "2026-12-22", version: 1, replaces: null, ...change,
});
/** A state where every rule is set and everything is allowed. Each test then changes one thing. */
const open = (change: Partial<Record<RuleKey, RuleValue>> = {}, rowChange: Partial<Rule> = {}) =>
  Object.entries({
    virtual_vcpr_allowed: true, new_patient_video_allowed: true, vcpr_validity: { in_person_months: 12, video_months: 6 }, exam_before_telemedicine: false,
    remote_rx_allowed: true, rx_max_supply_days: 14, rx_max_refills: 1, in_person_drug_classes: ["controlled"], rx_until_in_person: false, online_rx_sale_allowed: false, ...change,
  }).map(([key, value]) => row("US-CA", key as RuleKey, value, rowChange));

describe("the spec's seed rows are read as written", () => {
  test.each<[string, RuleKey, RuleValue]>([
    ["US-TX", "virtual_vcpr_allowed", false],
    ["US-AZ", "virtual_vcpr_allowed", true], ["US-AZ", "rx_max_supply_days", 14], ["US-AZ", "rx_max_refills", 1],
    ["US-FL", "virtual_vcpr_allowed", true], ["US-FL", "rx_max_supply_days", 30], ["US-FL", "rx_max_refills", 0],
    ["US-CA", "virtual_vcpr_allowed", true], ["US-CA", "vcpr_validity", { in_person_months: 12, video_months: 6 }],
    ["US-DC", "virtual_vcpr_allowed", true], ["US-ID", "virtual_vcpr_allowed", true], ["US-NJ", "virtual_vcpr_allowed", true],
    ["US-VA", "virtual_vcpr_allowed", true], ["US-VT", "virtual_vcpr_allowed", true], ["US-OH", "virtual_vcpr_allowed", true],
    ["US-UT", "new_patient_video_allowed", false], ["US-UT", "virtual_vcpr_allowed", false],
    ["CA-ON", "virtual_vcpr_allowed", true], ["CA-ON", "remote_rx_allowed", true], ["CA-ON", "in_person_drug_classes", ["controlled"]], ["CA-ON", "rx_until_in_person", true],
    ["GB", "remote_rx_allowed", true], ["GB", "in_person_drug_classes", ["antimicrobial", "antiparasitic", "controlled"]],
    ...["BE", "CZ", "DK", "FR", "IE", "NL", "PT", "ES"].map((c) => [c, "exam_before_telemedicine", true] as [string, RuleKey, RuleValue]),
    ["DE", "online_rx_sale_allowed", false], ["FR", "online_rx_sale_allowed", false],
  ])("%s %s", (code, key, value) => expect(findRule(seed, region(code), key, "2027-01-10")?.value).toEqual(value));
});

describe("California changes on 1 January 2027", () => {
  const visit = (at: string) => decide(ask("US-CA", { at, vcpr: { lastInPersonAt: "2026-09-01", lastVideoAt: null } }), seed);
  test("31 Dec 2026: no validity rule yet, so the exam does not count", () => {
    expect(visit("2026-12-31")).toMatchObject({ mode: "IN_PERSON_REQUIRED", fallbacks: expect.arrayContaining(["vcpr_validity"]) });
  });
  test("1 Jan 2027: a recent clinic exam allows video, but not prescribing", () => {
    expect(visit("2027-01-01")).toMatchObject({ mode: "TELEMEDICINE", reasons: ["vcpr_valid", "rx_not_allowed"], fallbacks: ["remote_rx_allowed"] });
  });
});

describe("the strictest answer wins", () => {
  test("unknown region", () => {
    expect(decide(ask("JP"), seed)).toMatchObject({ mode: "IN_PERSON_REQUIRED", rulesVersion: 0, ruleIds: [], reasons: ["region_unknown", "vcpr_not_valid", "exam_needed"] });
  });
  test("a rule checked 90 days ago counts, 91 days ago does not", () => {
    const at = "2027-01-10";
    expect(isStale({ checked_on: "2026-10-12" }, at)).toBe(false);
    expect(isStale({ checked_on: "2026-10-11" }, at)).toBe(true);
    expect(decide(ask("US-CA", { at }), open({}, { checked_on: "2026-10-12" })).mode).toBe("PRESCRIBE_LIMITED");
    expect(decide(ask("US-CA", { at }), open({}, { checked_on: "2026-10-11" })).mode).toBe("IN_PERSON_REQUIRED");
  });
  test("an out-of-date state rule does not fall back to a looser country rule", () => {
    const rules = [...open().filter((r) => r.key !== "virtual_vcpr_allowed"), row("US", "virtual_vcpr_allowed", true), row("US-CA", "virtual_vcpr_allowed", true, { checked_on: "2026-01-01" })];
    expect(decide(ask("US-CA"), rules)).toMatchObject({ mode: "IN_PERSON_REQUIRED", fallbacks: expect.arrayContaining(["virtual_vcpr_allowed"]) });
  });
  test.each<[RuleKey, string]>([["virtual_vcpr_allowed", "IN_PERSON_REQUIRED"], ["exam_before_telemedicine", "IN_PERSON_REQUIRED"], ["remote_rx_allowed", "TELEMEDICINE"], ["rx_max_supply_days", "TELEMEDICINE"]])(
    "missing %s", (key, mode) => expect(decide(ask("US-CA"), open().filter((r) => r.key !== key))).toMatchObject({ mode, fallbacks: expect.arrayContaining([key]) }),
  );
  test("an empty drug list blocks nothing, a missing one stops all prescribing", () => {
    expect(decide(ask("US-CA"), open({ in_person_drug_classes: [] }))).toMatchObject({ mode: "PRESCRIBE_LIMITED", blockedDrugClasses: [] });
    expect(decide(ask("US-CA"), open().filter((r) => r.key !== "in_person_drug_classes")).mode).toBe("TELEMEDICINE");
  });
  test("a broken check date counts as out of date", () => {
    expect(isStale({ checked_on: "" }, "2027-01-10")).toBe(true);
    expect(decide(ask("US-CA"), open({}, { checked_on: "" })).mode).toBe("IN_PERSON_REQUIRED");
  });
});

describe("the six steps", () => {
  test("an unlicensed vet can only give advice", () => {
    expect(decide(ask("US-CA", { licenseRegions: ["US-AZ"] }), open())).toMatchObject({ mode: "ADVICE", reasons: ["not_licensed"] });
    expect(decide(ask("US-CA", { licenseRegions: ["US"] }), open()).mode).toBe("ADVICE");
  });
  test("a national licence is enough outside the US and Canada", () => {
    expect(decide(ask("GB", { petRegion: region("GB-ENG"), licenseRegions: ["GB"] }), seed).mode).not.toBe("ADVICE");
  });
  test("an exam counts on its last day and not the day after", () => {
    const rules = open({ virtual_vcpr_allowed: false });
    const last = (at: string) => decide(ask("US-CA", { at, vcpr: { lastInPersonAt: "2026-01-10", lastVideoAt: null } }), rules).mode;
    expect(last("2027-01-10")).toBe("PRESCRIBE_LIMITED");
    expect(last("2027-01-11")).toBe("IN_PERSON_REQUIRED");
  });
  test("video exams have their own, shorter limit, and future dates never count", () => {
    const rules = open({ virtual_vcpr_allowed: false });
    const video = (lastVideoAt: string) => decide(ask("US-CA", { vcpr: { lastInPersonAt: null, lastVideoAt } }), rules).mode;
    expect(video("2026-07-10")).toBe("PRESCRIBE_LIMITED");
    expect(video("2026-07-09")).toBe("IN_PERSON_REQUIRED");
    expect(video("2027-01-11")).toBe("IN_PERSON_REQUIRED");
  });
  test("new patients need their own permission", () => {
    const rules = open({ new_patient_video_allowed: false });
    expect(decide(ask("US-CA", { isNewPatient: true }), rules).mode).toBe("IN_PERSON_REQUIRED");
    expect(decide(ask("US-CA", { isNewPatient: false }), rules).mode).toBe("PRESCRIBE_LIMITED");
  });
  test("prescribing carries the limits and the blocked classes", () => {
    expect(decide(ask("US-CA"), open({ rx_until_in_person: true }))).toMatchObject({
      mode: "PRESCRIBE_LIMITED", limits: { maxSupplyDays: 14, maxRefills: 1 }, blockedDrugClasses: ["controlled"], reasons: ["vcpr_not_valid", "virtual_vcpr_ok", "rx_allowed", "rx_until_exam"], fallbacks: [],
    });
  });
  test("a message can't start care, but a pet with a valid exam is treated as usual", () => {
    const message = (change: Partial<Input> = {}) => decide(ask("US-CA", { requestedMode: "async", ...change }), open());
    expect(message()).toMatchObject({ mode: "TRIAGE", limits: { maxSupplyDays: 0, maxRefills: 0 }, reasons: ["vcpr_not_valid", "virtual_vcpr_ok", "triage_only"] });
    expect(message({ vcpr: { lastInPersonAt: "2026-12-01", lastVideoAt: null } }).mode).toBe("PRESCRIBE_LIMITED");
    expect(message({ licenseRegions: [] }).mode).toBe("ADVICE");
    expect(decide(ask("US-CA", { requestedMode: "async" }), open({ virtual_vcpr_allowed: false })).mode).toBe("IN_PERSON_REQUIRED");
  });
  test("a clinic visit follows the same steps", () => {
    const rules = open();
    expect(decide(ask("US-CA", { requestedMode: "in_person" }), rules)).toEqual(decide(ask("US-CA"), rules));
  });
  test("prescribing goes only when every medicine asked for is blocked", () => {
    const actions = (drugClasses: string[]) => decide(ask("US-CA", { drugClasses }), open());
    expect(actions(["antimicrobial"]).allowedActions).toContain("prescribe");
    expect(actions(["antimicrobial", "controlled"])).toMatchObject({ allowedActions: expect.arrayContaining(["prescribe"]), blockedDrugClasses: ["controlled"], reasons: expect.arrayContaining(["drug_class_blocked"]) });
    expect(actions(["controlled"])).toMatchObject({ mode: "PRESCRIBE_LIMITED", allowedActions: ["advice", "triage", "clinic_exam", "treat"], reasons: expect.arrayContaining(["drug_class_blocked"]) });
  });
  test.each<[string, Partial<Input>, Partial<Record<RuleKey, RuleValue>>, string[]]>([
    ["an unlicensed vet", { licenseRegions: [] }, {}, ["advice"]],
    ["triage", { requestedMode: "async" }, {}, ["advice", "triage", "clinic_exam"]],
    ["telemedicine", {}, { remote_rx_allowed: false }, ["advice", "triage", "clinic_exam", "treat"]],
    ["limited prescribing", {}, {}, ["advice", "triage", "clinic_exam", "treat", "prescribe"]],
    ["a needed clinic exam", {}, { virtual_vcpr_allowed: false }, ["clinic_exam"]],
  ])("allowed actions for %s", (_, change, rules, actions) => expect(decide(ask("US-CA", change), open(rules)).allowedActions).toEqual(actions));
});

describe("versions", () => {
  const days = (rules: Rule[], at: string) => findRule(rules, region("US-CA"), "rx_max_supply_days", at)?.value ?? null;
  test("a rule that has ended leaves no rule, and the older one never comes back", () => {
    const rules = [
      row("US-CA", "rx_max_supply_days", 14, { version: 1 }),
      row("US-CA", "rx_max_supply_days", 7, { version: 2, effective_from: "2027-01-05", effective_to: "2027-02-01" }),
    ];
    expect(["2027-01-04", "2027-01-05", "2027-01-31", "2027-02-01"].map((at) => days(rules, at))).toEqual([14, 7, 7, null]);
    expect(lastStarted(rules, region("US-CA"), "rx_max_supply_days", "2027-03-01")?.version).toBe(2);
  });
  test("editing today's rule does not cancel a change that is waiting", () => {
    const rules = [
      row("US-CA", "rx_max_supply_days", 14, { version: 1 }),
      row("US-CA", "rx_max_supply_days", 7, { version: 2, effective_from: "2027-02-01" }),
      row("US-CA", "rx_max_supply_days", 30, { version: 3, effective_from: "2027-01-10" }),
    ];
    expect(["2027-01-09", "2027-01-10", "2027-01-31", "2027-02-01"].map((at) => days(rules, at))).toEqual([14, 30, 30, 7]);
  });
  test("a waiting change can move to a later or an earlier day, and the old day no longer counts", () => {
    const now = row("US-CA", "rx_max_supply_days", 30, { version: 1 });
    const waiting = row("US-CA", "rx_max_supply_days", 7, { version: 2, effective_from: "2027-02-01" });
    const later = row("US-CA", "rx_max_supply_days", 7, { version: 3, effective_from: "2027-03-01", replaces: waiting.id });
    const earlier = row("US-CA", "rx_max_supply_days", 10, { version: 3, effective_from: "2027-01-15", replaces: waiting.id });
    const on = ["2027-01-14", "2027-01-15", "2027-02-01", "2027-03-01"];
    expect(on.map((at) => days([now, waiting, later], at))).toEqual([30, 30, 30, 7]);
    expect(on.map((at) => days([now, waiting, earlier], at))).toEqual([30, 10, 10, 10]);
    // Moved twice: the first row stays replaced although its replacement was replaced too.
    const again = row("US-CA", "rx_max_supply_days", 5, { version: 4, effective_from: "2027-04-01", replaces: later.id });
    expect(["2027-02-01", "2027-03-01", "2027-04-01"].map((at) => days([now, waiting, later, again], at))).toEqual([30, 30, 5]);
  });
  test("a waiting change that was corrected on the same day, then moved, never brings the first answer back", () => {
    const rules = [
      row("US-CA", "rx_max_supply_days", 30, { version: 1 }),
      row("US-CA", "rx_max_supply_days", 90, { version: 2, effective_from: "2027-02-01" }),
      row("US-CA", "rx_max_supply_days", 7, { id: "typo-fixed", version: 3, effective_from: "2027-02-01" }),
      row("US-CA", "rx_max_supply_days", 7, { version: 4, effective_from: "2027-03-01", replaces: "typo-fixed" }),
    ];
    expect(["2027-02-01", "2027-03-01"].map((at) => days(rules, at))).toEqual([30, 7]);
  });
  test("a change moved onto another waiting day, then on, does not bring that day's old answer back", () => {
    const rules = [
      row("US-CA", "rx_max_supply_days", 30, { version: 1 }),
      row("US-CA", "rx_max_supply_days", 10, { id: "feb", version: 2, effective_from: "2027-02-01" }),
      row("US-CA", "rx_max_supply_days", 5, { version: 3, effective_from: "2027-03-01" }),
      row("US-CA", "rx_max_supply_days", 10, { id: "mar", version: 4, effective_from: "2027-03-01", replaces: "feb" }),
      row("US-CA", "rx_max_supply_days", 10, { version: 5, effective_from: "2027-04-01", replaces: "mar" }),
    ];
    expect(["2027-02-01", "2027-03-01", "2027-04-01"].map((at) => days(rules, at))).toEqual([30, 30, 10]);
  });
  test("a waiting change that is withdrawn never takes effect, and the state follows its country again", () => {
    const law = (r: Rule[], at: string) => findRule(r, region("GB-SCT"), "remote_rx_allowed", at)?.value ?? null;
    const waiting = row("GB-SCT", "remote_rx_allowed", false, { effective_from: "2027-02-01" });
    const gone = { ...waiting, id: "gone", version: 2, replaces: waiting.id, withdrawn: true };
    const rules = [row("GB", "remote_rx_allowed", true), waiting];
    expect(law(rules, "2027-02-01")).toBe(false);
    expect(law([...rules, gone], "2027-02-01")).toBe(true);
    // The same day can be used again later.
    expect(law([...rules, gone, { ...waiting, id: "again", version: 3 }], "2027-02-01")).toBe(false);
  });
  test("after a state's stricter rule ends, the country's looser rule does not take over", () => {
    const rules = [row("GB", "remote_rx_allowed", true), row("GB-SCT", "remote_rx_allowed", false, { effective_from: "2027-01-05", effective_to: "2027-02-01" })];
    const scotland = (at: string) => findRule(rules, region("GB-SCT"), "remote_rx_allowed", at)?.value ?? null;
    expect(["2027-01-04", "2027-01-05", "2027-01-31", "2027-02-01"].map(scotland)).toEqual([true, false, false, null]);
  });
  test("on the same start day the newest version wins, whatever the order of the rows", () => {
    const rules = [row("US-CA", "rx_max_supply_days", 7, { version: 2 }), row("US-CA", "rx_max_supply_days", 14, { version: 1 })];
    expect(days(rules, "2027-01-10")).toBe(7);
  });
  test("the state's row beats the country's, whatever the version", () => {
    const rules = [row("US", "virtual_vcpr_allowed", false, { version: 9 }), row("US-CA", "virtual_vcpr_allowed", true)];
    expect(findRule(rules, region("US-CA"), "virtual_vcpr_allowed", "2027-01-10")?.value).toBe(true);
  });
});

test("adding months never spills into the next month", () => {
  expect(addMonths("2026-08-31", 6)).toBe("2027-02-28");
  expect(addMonths("2023-08-31", 6)).toBe("2024-02-29");
  expect(addMonths("2026-12-15", 12)).toBe("2027-12-15");
});

test("with only the spec's rows, no region lets a new patient start by video", () => {
  const regions = [...new Set(seed.map((r) => r.subdivision ?? r.country))].filter((r) => r !== "US"); // a US licence is always for one state
  const modes = regions.map((r) => decide(ask(r, { isNewPatient: true }), seed).mode);
  expect(new Set(modes)).toEqual(new Set(["IN_PERSON_REQUIRED"]));
});
