import { STATUS, type Status } from "@repo/core";
import { expect, test } from "vitest";
import {
  getClinic,
  getPatientRecord,
  getPatients,
  getReferralClinics,
  getReferrals,
  getStaffMembers,
  getVisits,
  type Referral,
} from "./data";
import { dateInZone } from "./dates";
import { splitRecord } from "./patient-record";
import { byAttention, daysWithoutUpdate, isOverdue, lastStep, linkWorksUntil, needsNote, nextStage } from "./referrals";
import { OTHER_CLINIC, referralFormSchema } from "./setup-schemas";

const ZONE = "America/Los_Angeles";
const reached = (...stages: [Status<"referral">, string][]): Pick<Referral, "direction" | "urgency" | "history"> => ({
  direction: "outgoing",
  urgency: "routine",
  history: stages.map(([status, at]) => ({ status, at, byId: null, note: "" })),
});

test("the clinic that sent a referral closes it, and the other one reports back", () => {
  const next = (direction: Referral["direction"], status: Status<"referral">) =>
    nextStage({ ...reached([status, "2027-01-10T18:00:00Z"]), direction });
  expect(STATUS.referral.map((status) => next("outgoing", status))).toEqual([
    "received",
    "appointment_set",
    "report_back",
    "closed",
    null,
  ]);
  expect(STATUS.referral.map((status) => next("incoming", status))).toEqual([
    "received",
    "appointment_set",
    "report_back",
    null,
    null,
  ]);

  const needs = (direction: Referral["direction"], from: Status<"referral">, to: Status<"referral">) =>
    needsNote({ ...reached([from, "2027-01-10T18:00:00Z"]), direction }, to);
  // What we only heard, and why a referral ends early, is written down.
  expect(needs("outgoing", "sent", "received")).toBe(true);
  expect(needs("outgoing", "received", "closed")).toBe(true);
  expect(needs("outgoing", "report_back", "closed")).toBe(false);
  expect(needs("incoming", "sent", "received")).toBe(false);
  expect(needs("incoming", "appointment_set", "report_back")).toBe(true);
});

test("an open referral is overdue once nothing changed for the number of days in the settings", () => {
  // Still January 6 at the clinic.
  const referral = reached(["sent", "2027-01-02T18:00:00Z"], ["received", "2027-01-07T07:30:00Z"]);
  expect(daysWithoutUpdate(referral, "2027-01-14", ZONE)).toBe(8);
  expect(isOverdue(referral, 8, "2027-01-14", ZONE)).toBe(true);
  expect(isOverdue(referral, 9, "2027-01-14", ZONE)).toBe(false);
  const closed = reached(["sent", "2026-10-01T18:00:00Z"], ["closed", "2026-10-02T18:00:00Z"]);
  expect(isOverdue(closed, 1, "2027-01-14", ZONE)).toBe(false);

  const newer = reached(["sent", "2027-01-09T18:00:00Z"]);
  const closedLater = reached(["sent", "2026-10-01T18:00:00Z"], ["closed", "2026-12-02T18:00:00Z"]);
  const urgent = { ...reached(["sent", "2027-01-13T18:00:00Z"]), urgency: "urgent" as const };
  expect([closed, newer, closedLater, referral, urgent].sort(byAttention)).toEqual([urgent, referral, newer, closedLater, closed]);
  // We reported back, so only the clinic that sent it can still do something.
  expect(isOverdue({ ...reached(["report_back", "2026-12-01T18:00:00Z"]), direction: "incoming" }, 7, "2027-01-14", ZONE)).toBe(false);
  expect(linkWorksUntil(referral, ZONE)).toBe("2027-02-01");
});

test("a clinic that is not on the list needs a name and an email address", () => {
  const values = { clinicId: OTHER_CLINIC, clinicName: " ", email: "nope", reason: "", urgency: "soon", recordIds: [] };
  const problems = referralFormSchema.safeParse(values).error?.issues.map(({ path }) => path[0]);
  expect(problems?.sort()).toEqual(["clinicName", "email", "reason"]);
  expect(
    referralFormSchema.safeParse({ ...values, clinicName: "Bay Eyes", email: "Hi@BayEyes.example", reason: "Cloudy eye" }).data,
  ).toMatchObject({ clinicName: "Bay Eyes", email: "hi@bayeyes.example" });
  // What is left in the hidden fields does not matter for a clinic from the list.
  expect(referralFormSchema.safeParse({ ...values, clinicId: "a", reason: "Cloudy eye" }).success).toBe(true);
});

test("the dummy referrals agree with the patients, the visits and the records", async () => {
  const [{ now, timezone, settings }, referrals, clinics, patients, visits, staff] = await Promise.all([
    getClinic(),
    getReferrals(),
    getReferralClinics(),
    getPatients(),
    getVisits(),
    getStaffMembers(),
  ]);
  const today = dateInZone(now, timezone);
  const outgoing = referrals.filter(({ direction }) => direction === "outgoing");
  expect(outgoing.map((referral) => lastStep(referral).status).sort()).toEqual([...STATUS.referral].sort());
  expect(referrals.length - outgoing.length).toBe(2);
  expect(referrals.filter((referral) => isOverdue(referral, settings.referralOverdueDays, today, timezone))).toHaveLength(1);

  for (const { direction, clinic, patientId, visitId, pet, ownerName, records, history } of referrals) {
    const stages = history.map(({ status }) => STATUS.referral.indexOf(status));
    expect(stages).toEqual([...new Set(stages)].sort());
    expect(stages[0]).toBe(0);
    const times = history.map(({ at }) => at);
    expect(times).toEqual(times.toSorted());
    expect(times[times.length - 1] <= now).toBe(true);
    for (const [step, { status, byId, note }] of history.entries()) {
      if (byId) expect(["vet", "nurse"]).toContain(staff.find(({ id }) => id === byId)?.role);
      const before = { direction, history: history.slice(0, step) };
      if (byId && step > 0 && needsNote(before, status)) expect(note).not.toBe("");
    }
    // Only the clinic that sends the referral sends and closes it.
    for (const { status, byId } of history) {
      if (status === "sent" || status === "closed") expect(byId !== null).toBe(direction === "outgoing");
    }

    if (direction === "incoming") {
      expect(patientId).toBeNull();
      continue;
    }
    expect(clinics).toContainEqual(expect.objectContaining(clinic));
    const patient = patients.find(({ id }) => id === patientId);
    if (!patient) throw new Error(`${pet.name} is not a patient`);
    expect({ ...pet, ownerName }).toEqual({
      name: patient.name,
      species: patient.species,
      breed: patient.breed,
      ownerName: patient.owner.fullName,
    });
    const sentOn = dateInZone(history[0].at, timezone);
    const { timeline } = splitRecord(await getPatientRecord(patient.id), today);
    for (const record of records) {
      expect(timeline).toContainEqual(expect.objectContaining(record));
      expect(record.date <= sentOn).toBe(true);
    }
    if (visitId) {
      const visit = visits.find(({ id }) => id === visitId);
      expect(visit?.patientId).toBe(patientId);
      expect(visit && visit.startsAt < history[0].at).toBe(true);
    }
  }
});
