import { describe, expect, it } from "vitest";
import { getClinic, getEstimates, getFollowUps, getPatients, getStaffMembers, getReportData, getVisits } from "./data";
import { dateInZone, daysBetween } from "./dates";
import { estimateStatus, estimateTotal, validUntil } from "./estimates";
import { careWonBack, dueFollowUps, isOpen } from "./follow-ups";
import { buildReport, presetRange } from "./reports";
import { estimateSchema, followUpChangeSchema } from "./setup-schemas";

const ZONE = "America/Los_Angeles";

describe("an estimate", () => {
  it("expires on the day after the 30 days it was open", () => {
    const sent = { status: "sent", sentAt: "2026-12-15T06:30:00Z" } as const; // still December 14 in the clinic
    expect(validUntil(sent.sentAt, ZONE)).toBe("2027-01-13");
    expect(estimateStatus(sent, "2027-01-13", ZONE)).toBe("sent");
    expect(estimateStatus(sent, "2027-01-14", ZONE)).toBe("expired");
    expect(estimateStatus({ ...sent, status: "accepted" }, "2027-03-01", ZONE)).toBe("accepted");
  });

  const line = { id: "c0000000-0000-4000-8000-000000000999", description: "X-ray", quantity: "3", price: "10.10" };
  const problems = (deposit: string, lines = [line]) =>
    estimateSchema.safeParse({ lines, deposit }).error?.issues.map(({ path, message }) => [path.join("."), message]) ?? [];

  it("takes no deposit above the total, to the cent", () => {
    expect(problems("30.30")).toEqual([]);
    expect(problems("30.31")).toEqual([["deposit", "depositOverTotal"]]);
    expect(problems("some")).toEqual([["deposit", "amount"]]);
    expect(estimateSchema.parse({ lines: [line], deposit: "" })).toMatchObject({ deposit: 0, lines: [{ quantity: 3, price: 1010 }] });
  });

  it("needs lines with a quantity and a price", () => {
    expect(problems("", [])).toEqual([["lines", "noLines"]]);
    expect(problems("", [{ ...line, quantity: "0", price: "0" }])).toEqual([
      ["lines.0.quantity", "quantity"],
      ["lines.0.price", "linePrice"],
    ]);
  });
});

it("lets a late follow-up keep its day, but not move to another day in the past", () => {
  const change = (nextActionOn: string, hasVisit = false) =>
    followUpChangeSchema("2027-01-14", hasVisit, "2027-01-12").safeParse({ assigneeId: "", nextActionOn });
  expect(change("2027-01-12").data).toEqual({ assigneeId: null, nextActionOn: "2027-01-12" });
  expect(change("2027-01-13").success).toBe(false);
  expect(change("2027-01-14").success).toBe(true);
  expect(change("", true).data).toEqual({ assigneeId: null, nextActionOn: null });
});

describe("the demo data", async () => {
  const [clinic, estimates, followUps, patients, staff, visits, reportData] = await Promise.all([
    getClinic(),
    getEstimates(),
    getFollowUps(),
    getPatients(),
    getStaffMembers(),
    getVisits(),
    getReportData(),
  ]);
  const today = dateInZone(clinic.now, clinic.timezone);

  it("gives the numbers Today and the reports show", () => {
    const { cents, count } = buildReport(reportData, presetRange("month", today)).careWonBack;
    expect(careWonBack(followUps, "2027-01")).toEqual({ count, amountCents: cents });
    expect(dueFollowUps(followUps, visits, today)).toHaveLength(3);
    const isOff = visits.map((visit) => ({ ...visit, status: "cancelled" as const }));
    const booked = followUps.filter(({ stage }) => stage === "booked");
    expect(dueFollowUps(booked, visits, today)).toEqual([]);
    expect(booked.length).toBeGreaterThan(0);
    expect(dueFollowUps(booked, isOff, today)).toEqual(booked);
    expect(careWonBack(followUps, "2026-11")).toEqual({ count: 0, amountCents: 0 });
  });

  it("has estimates that agree with the patients, visits and staff", () => {
    for (const estimate of estimates) {
      const { status, sentAt, answeredAt, declinedReason, lines, depositCents } = estimate;
      const patient = patients.find(({ id }) => id === estimate.patientId);
      expect(patient).toMatchObject({ name: estimate.petName, owner: { fullName: estimate.ownerName }, deceasedOn: null });
      if (estimate.visitId) expect(visits.find(({ id }) => id === estimate.visitId)?.patientId).toBe(estimate.patientId);
      expect(["vet", "nurse"]).toContain(staff.find(({ id }) => id === estimate.createdById)?.role);
      expect(depositCents).toBeLessThanOrEqual(estimateTotal(lines));
      expect(sentAt === null).toBe(status === "draft");
      expect(answeredAt !== null).toBe(status === "accepted" || status === "declined");
      expect(declinedReason !== null).toBe(status === "declined");
      expect(sentAt === null || sentAt < clinic.now).toBe(true);
    }
  });

  it("has one follow-up for every declined estimate, and each one is complete", () => {
    expect(followUps.map(({ estimateId }) => estimateId).sort()).toEqual(
      estimates.filter(({ status }) => status === "declined").map(({ id }) => id).sort(),
    );
    for (const followUp of followUps) {
      const estimate = estimates.find(({ id }) => id === followUp.estimateId);
      const visit = visits.find(({ id }) => id === followUp.visitId);
      const declinedOn = dateInZone(estimate?.answeredAt ?? "", clinic.timezone);
      expect(followUp.patientId).toBe(estimate?.patientId);
      expect(visit === undefined || visit.patientId === followUp.patientId).toBe(true);
      expect(followUp.assigneeId === null || staff.some(({ id }) => id === followUp.assigneeId)).toBe(true);
      expect(followUp.log.every(({ at, byId }) => at > (estimate?.answeredAt ?? "") && staff.some(({ id }) => id === byId))).toBe(true);
      expect(followUp.closedOn === null).toBe(isOpen(followUp));
      expect(followUp.recoveredCents !== null).toBe(followUp.stage === "closed_won");
      expect(followUp.closeReason !== null).toBe(followUp.stage === "closed_lost");
      expect(followUp.nextActionOn !== null).toBe(followUp.stage === "new" || followUp.stage === "contacted");
      if (followUp.stage === "booked") expect(visit?.status).toBe("booked");
      if (followUp.stage === "closed_won" && visit) expect(visit.status).toBe("completed");
      if (followUp.stage === "new") expect(daysBetween(declinedOn, followUp.nextActionOn ?? "")).toBe(2);
    }
  });
});
