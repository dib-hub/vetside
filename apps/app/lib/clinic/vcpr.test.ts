import { STATUS } from "@repo/core";
import { expect, test } from "vitest";
import { getClinic, getPatients, getRules, getVcprEvents, getVisits } from "./data";
import { dateInZone } from "./dates";
import { bySoonestEnd, lastExam, vcprStatus, vcprValidity } from "./vcpr";

test("the soonest to run out comes first, and pets that have died come last", () => {
  const row = (status: "valid" | "expired" | "none", validUntil: string | null, deceasedOn: string | null = null) => ({
    status,
    validUntil,
    deceasedOn,
  });
  const inOrder = [
    row("expired", "2026-11-20"),
    row("valid", "2027-08-19"),
    row("expired", null),
    row("none", null),
    row("valid", "2027-02-01", "2026-11-03"),
  ];
  expect(inOrder.toReversed().sort(bySoonestEnd)).toEqual(inOrder);
});

test("the dummy exams give the tracker every status, and a region without a checked rule", async () => {
  const [{ now, timezone }, patients, rules, exams, visits] = await Promise.all([
    getClinic(),
    getPatients(),
    getRules(),
    getVcprEvents(),
    getVisits(),
  ]);
  const today = dateInZone(now, timezone);
  const alive = patients.filter(({ deceasedOn }) => !deceasedOn);
  const rows = alive.map(({ id, region }) => {
    const events = exams.filter(({ patientId }) => patientId === id);
    return { events, validity: vcprValidity(rules, region, today), ...vcprStatus(events, vcprValidity(rules, region, today), today) };
  });
  expect([...new Set(rows.map(({ status }) => status))].sort()).toEqual([...STATUS.vcpr].sort());
  expect(rows.some(({ events, validity, status }) => events.length > 0 && !validity && status === "expired")).toBe(true);

  for (const { occurredOn, patientId, visitId } of exams) {
    expect(occurredOn <= today).toBe(true);
    const diedOn = patients.find(({ id }) => id === patientId)?.deceasedOn;
    if (diedOn) expect(occurredOn <= diedOn).toBe(true);
    if (visitId) expect(visits.find(({ id }) => id === visitId)?.patientId).toBe(patientId);
  }
  expect(
    lastExam(
      [
        { kind: "video_exam", occurredOn: "2027-01-02" },
        { kind: "in_person_exam", occurredOn: "2026-05-01" },
        { kind: "in_person_exam", occurredOn: "2026-06-01" },
      ],
      "in_person_exam",
    ),
  ).toBe("2026-06-01");
});
