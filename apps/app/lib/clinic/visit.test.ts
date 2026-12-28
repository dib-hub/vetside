import { expect, test } from "vitest";
import {
  getClinic,
  getIntakes,
  getPatientRecord,
  getPatients,
  getPlans,
  getRuleDecisions,
  getRules,
  getStaffMembers,
  getVcprEvents,
  getVisitNotes,
  getVisits,
  type RuleDecision,
  type Visit,
} from "./data";
import { addMonths, dateInZone } from "./dates";
import { agreedToAi, splitRecord } from "./patient-record";
import { rulesFor } from "./rules";
import { planSchemaFor } from "./setup-schemas";
import { vcprStatus } from "./vcpr";
import { decisionInForce, planProblems, prescribingLimits, stricterPaths, VISIT_PATHS } from "./visit-path";

const decision: RuleDecision = {
  visitId: "30000000-0000-4000-8000-000000000013",
  path: "prescribe_limited",
  maxSupplyDays: 14,
  maxRefills: 1,
  blockedDrugClasses: ["controlled"],
  reasons: [],
  ruleIds: [],
  stricter: [],
};
const choose = (path: RuleDecision["path"]) => ({
  ...decision,
  stricter: [{ path, reason: "Cannot judge this by video", chosenById: "v", chosenAt: "2027-01-14T18:35:00Z" }],
});

test("a vet can only choose a stricter path than the visit has now", () => {
  expect(stricterPaths(decision)).toEqual(["telemedicine", "triage", "advice", "in_person_required"]);
  expect(stricterPaths(choose("triage"))).toEqual(["advice", "in_person_required"]);
  expect(stricterPaths(choose("in_person_required"))).toEqual([]);
});

test("a video visit without a decision for its vet and day gets the strictest path", () => {
  const visit = { id: "v1", mode: "video", vetId: "patel", startsAt: "2027-01-15T01:30:00Z" } as const;
  const path = (changes: Partial<Pick<Visit, "mode" | "vetId" | "startsAt">>, saved: RuleDecision | null = decision) =>
    decisionInForce({ ...visit, ...changes }, visit, saved, "America/Los_Angeles")?.path;
  expect(path({})).toBe("prescribe_limited");
  // Still January 14 in the clinic.
  expect(path({ startsAt: "2027-01-15T07:30:00Z" })).toBe("prescribe_limited");
  expect(path({ startsAt: "2027-01-15T08:30:00Z" })).toBe("in_person_required");
  expect(path({ vetId: "reyes" })).toBe("in_person_required");
  expect(path({}, null)).toBe("in_person_required");
  expect(path({ mode: "in_person" }, null)).toBeUndefined();
  const unchecked = decisionInForce(visit, visit, null, "UTC");
  expect(planProblems([{ durationDays: 1, refills: 0, drugClass: "none" }], prescribingLimits(unchecked))).toHaveLength(1);
});

test("a plan is held to the supply, the refills and the drug classes of its visit", () => {
  const limits = prescribingLimits(decision);
  const errors = (durationDays: number, refills: number, drugClass: "none" | "controlled") =>
    planProblems([{ durationDays, refills, drugClass }], limits).map(({ error }) => error);
  expect(errors(14, 1, "none")).toEqual([]);
  expect(errors(15, 1, "none")).toEqual(["supplyLimit"]);
  expect(errors(14, 2, "none")).toEqual(["refillLimit"]);
  expect(errors(15, 2, "controlled")).toEqual(["supplyLimit", "refillLimit", "drugClassLimit"]);
});

test("only one path allows prescribing, and a visit in the clinic has no limits", () => {
  const medicine = { durationDays: 1, refills: 0, drugClass: "none" } as const;
  for (const path of VISIT_PATHS.slice(1)) {
    expect(planProblems([medicine], prescribingLimits(choose(path)))).toEqual([{ index: 0, field: "name", error: "noPrescribing" }]);
  }
  expect(planProblems([{ durationDays: 365, refills: 12, drugClass: "controlled" }], prescribingLimits(null))).toEqual([]);
});

test("the plan form says what is wrong at the field it belongs to", () => {
  const medicine = {
    id: "9a000000-0000-4000-8000-000000000001",
    name: "Carprofen 75 mg",
    dose: "One tablet",
    frequency: "Twice a day",
    durationDays: "15",
    refills: "0",
    drugClass: "none",
  };
  const check = (plan: object) =>
    planSchemaFor(prescribingLimits(decision), "2027-01-14").safeParse({ medicines: [], nextCheckOn: "", watchFor: "", ...plan });
  const issues = (plan: object) => check(plan).error?.issues.map(({ path, message }) => [path.join("."), message]);
  expect(issues({ medicines: [medicine] })).toEqual([["medicines.0.durationDays", "supplyLimit"]]);
  expect(issues({ medicines: [{ ...medicine, durationDays: "1.5", drugClass: "" }] })).toEqual([
    ["medicines.0.durationDays", "supplyDays"],
    ["medicines.0.drugClass", "drugClass"],
  ]);
  expect(issues({ nextCheckOn: "2027-01-14" })).toEqual([["nextCheckOn", "nextCheck"]]);
  expect(check({ nextCheckOn: "2027-01-15", watchFor: " Limping \n\n Vomiting" }).data).toEqual({
    medicines: [],
    nextCheckOn: "2027-01-15",
    watchFor: ["Limping", "Vomiting"],
  });
});

test("the relationship lasts through its last day, counted from the exam that lasts longest", () => {
  const validity = { inPersonMonths: 12, videoMonths: 6 };
  const status = (today: string, ...exams: [kind: "in_person_exam" | "video_exam", occurredOn: string][]) =>
    vcprStatus(exams.map(([kind, occurredOn]) => ({ kind, occurredOn })), validity, today);
  expect(status("2027-01-14")).toEqual({ status: "none", validUntil: null });
  expect(status("2027-01-14", ["in_person_exam", "2026-01-14"])).toEqual({ status: "expiring", validUntil: "2027-01-14" });
  expect(status("2027-01-15", ["in_person_exam", "2026-01-14"]).status).toBe("expired");
  expect(status("2027-01-14", ["in_person_exam", "2026-02-13"]).status).toBe("expiring");
  expect(status("2027-01-14", ["in_person_exam", "2026-02-14"]).status).toBe("valid");
  expect(status("2027-01-14", ["in_person_exam", "2026-09-01"], ["video_exam", "2027-01-11"]).validUntil).toBe("2027-09-01");
  expect(vcprStatus([{ kind: "in_person_exam", occurredOn: "2027-01-14" }], null, "2027-01-14").status).toBe("expired");
  expect(addMonths("2027-08-31", 6)).toBe("2028-02-29");
});

test("the dummy decisions follow the rules, the licenses and the relationship", async () => {
  const [{ timezone }, visits, decisions, rules, staff, patients, events] = await Promise.all([
    getClinic(),
    getVisits(),
    getRuleDecisions(),
    getRules(),
    getStaffMembers(),
    getPatients(),
    getVcprEvents(),
  ]);
  expect(decisions.map(({ visitId }) => visitId).sort()).toEqual(
    visits.filter(({ mode }) => mode === "video").map(({ id }) => id).sort(),
  );
  for (const { visitId, path, maxSupplyDays, maxRefills, ruleIds } of decisions) {
    const visit = visits.find(({ id }) => id === visitId);
    const patient = patients.find(({ id }) => id === visit?.patientId);
    if (!visit || !patient) throw new Error(`${visitId} has no visit or patient`);
    const day = dateInZone(visit.startsAt, timezone);
    const inForce = rulesFor(rules, patient.region, day).filter(({ status }) => status === "verified");
    const answer = (key: string) => inForce.find((row) => row.key === key)?.rule?.value;
    for (const id of ruleIds) expect(inForce.map(({ rule }) => rule?.id)).toContain(id);

    const isLicensed = staff
      .find(({ id }) => id === visit.vetId)
      ?.licenses.some(({ region, expiresOn }) => region === patient.region && expiresOn >= day);
    const validity = inForce.find(({ key }) => key === "vcpr_validity")?.rule;
    const before = events.filter(({ patientId, occurredOn }) => patientId === patient.id && occurredOn < day);
    const vcpr = vcprStatus(before, validity?.key === "vcpr_validity" ? validity.value : null, day).status;
    const startsByVideo =
      answer("virtual_vcpr_allowed") === true &&
      answer("new_patient_video_allowed") === true &&
      answer("exam_before_telemedicine") === false;

    // The steps on spec page 7.
    const expected = !isLicensed
      ? "advice"
      : vcpr !== "valid" && vcpr !== "expiring" && !startsByVideo
        ? "in_person_required"
        : answer("remote_rx_allowed") === true
          ? "prescribe_limited"
          : "telemedicine";
    expect(path, `${patient.name} on ${day}`).toBe(expected);
    if (path === "prescribe_limited") {
      expect([maxSupplyDays, maxRefills]).toEqual([answer("rx_max_supply_days"), answer("rx_max_refills")]);
    }
  }
});

test("the dummy intakes, notes and plans match their visits", async () => {
  const [{ now, timezone }, visits, intakes, notes, plans, decisions, patients] = await Promise.all([
    getClinic(),
    getVisits(),
    getIntakes(),
    getVisitNotes(),
    getPlans(),
    getRuleDecisions(),
    getPatients(),
  ]);
  for (const visit of visits) {
    const label = `${visit.pet.name} at ${visit.startsAt}`;
    const patient = patients.find(({ id }) => id === visit.patientId);
    const intake = intakes.find(({ visitId }) => visitId === visit.id);
    const summary = intake?.summary;
    expect(Boolean(intake), label).toBe(visit.intakeStatus !== "not_started");
    expect(intake?.approvedAt != null, label).toBe(visit.intakeStatus === "approved");
    if (visit.intakeStatus === "submitted") expect(summary, label).toBeNull();
    if (["summary_ready", "approved"].includes(visit.intakeStatus)) expect(summary, label).toBeTruthy();
    if (summary) {
      if (!patient) throw new Error(`${label} has an intake but no patient`);
      if (summary.writtenBy === "ai") expect(agreedToAi(patient), label).toBe(true);
      // An unconfirmed entry must never be shown as a fact.
      const { timeline } = splitRecord(await getPatientRecord(patient.id), dateInZone(now, timezone));
      expect(timeline.map(({ id }) => id), label).toEqual(expect.arrayContaining(summary.relevantItemIds));
    }

    const note = notes.find(({ visitId }) => visitId === visit.id);
    const plan = plans.find(({ visitId }) => visitId === visit.id);
    expect(Boolean(note?.ownerSummary), label).toBe(visit.ownerSummaryStatus !== null);
    expect(note?.sentAt != null, label).toBe(visit.ownerSummaryStatus === "sent");
    const decided = decisions.find(({ visitId }) => visitId === visit.id) ?? null;
    expect(planProblems(plan?.medicines ?? [], prescribingLimits(decided)), label).toEqual([]);
  }
});
