import { expect, test } from "vitest";
import { columnContent, shownHours } from "@/components/clinic/calendar/columns";
import { getAvailability, getClinic, getPatients, getServices, getTimeOff, getVets, getVisits, type Visit } from "./data";
import { dateInZone, momentInZone, timeInZone, weekdayOf } from "./dates";
import { canMarkNoShow, freeSlots, minutesOnDate, overlaps, refundCents, takesTime } from "./schedule";
import { availabilitySchema, blockTimeSchema } from "./setup-schemas";

const ZONE = "America/Los_Angeles";
const VET = "20000000-0000-4000-8000-000000000002";
const PLACE = "10000000-0000-4000-8000-000000000001";
const MONDAY = "2027-01-18";

const service = { id: "s1", mode: "video", durationMin: 20, bufferMin: 10 } as const;
const hours = { id: "h1", vetId: VET, locationId: PLACE, weekday: 0, from: "09:00", to: "11:00", mode: "any" } as const;
const visitAt = (from: string, to: string, status: Visit["status"] = "booked") =>
  ({ id: "v1", vetId: VET, serviceId: "s1", status, startsAt: momentInZone(MONDAY, from, ZONE), endsAt: momentInZone(MONDAY, to, ZONE) }) as Visit;
const times = (changes: Partial<Parameters<typeof freeSlots>[0]> = {}) =>
  freeSlots({
    date: MONDAY,
    vetId: VET,
    service,
    availability: [hours],
    visits: [],
    timeOff: [],
    services: [service],
    clinic: { now: "2027-01-14T18:35:00Z", timezone: ZONE },
    ...changes,
  }).map(({ time }) => time);

test("a clock time becomes the right moment on both sides of a clock change", () => {
  // Pacific clocks go forward at 2 AM on March 14 and back at 2 AM on November 7, 2027.
  expect(momentInZone("2027-03-13", "09:00", ZONE)).toBe("2027-03-13T17:00:00.000Z");
  expect(momentInZone("2027-03-14", "00:00", ZONE)).toBe("2027-03-14T08:00:00.000Z");
  expect(momentInZone("2027-03-14", "09:00", ZONE)).toBe("2027-03-14T16:00:00.000Z");
  expect(momentInZone("2027-11-07", "00:00", ZONE)).toBe("2027-11-07T07:00:00.000Z");
  expect(momentInZone("2027-11-07", "09:00", ZONE)).toBe("2027-11-07T17:00:00.000Z");
  expect(momentInZone("2027-01-14", "09:00", "Europe/Berlin")).toBe("2027-01-14T08:00:00.000Z");
});

test("free times fill the vet's hours, and the visit ends inside them", () => {
  expect(times()).toEqual(["09:00", "09:15", "09:30", "09:45", "10:00", "10:15", "10:30"]);
  expect(times({ date: "2027-01-19" })).toEqual([]);
  expect(times({ vetId: "someone else" })).toEqual([]);
  expect(times({ availability: [{ ...hours, mode: "in_person" }] })).toEqual([]);
});

test("a visit keeps its own time and its buffer, and leaves room for the buffer of the visit before it", () => {
  // 10:00 to 10:20, then 10 minutes of buffer. A visit before it must end by 9:50.
  expect(times({ visits: [visitAt("10:00", "10:20")] })).toEqual(["09:00", "09:15", "09:30", "10:30"]);
  for (const status of ["cancelled", "expired", "no_show"] as const) {
    expect(times({ visits: [visitAt("10:00", "10:20", status)] })).toHaveLength(7);
  }
  expect(times({ visits: [visitAt("10:00", "10:20", "pending_payment")] })).not.toContain("10:00");
  expect(times({ visits: [visitAt("10:00", "10:20")], movingVisitId: "v1" })).toHaveLength(7);
});

test("blocked time and the past are not free", () => {
  const block = { id: "b1", vetId: VET, reason: "", startsAt: momentInZone(MONDAY, "00:00", ZONE), endsAt: momentInZone(MONDAY, "10:00", ZONE) };
  expect(times({ timeOff: [block] })).toEqual(["10:00", "10:15", "10:30"]);
  expect(times({ timeOff: [{ ...block, vetId: "someone else" }] })).toHaveLength(7);
  expect(times({ clinic: { now: momentInZone(MONDAY, "10:15", ZONE), timezone: ZONE } })).toEqual(["10:15", "10:30"]);
});

test("a no-show can be marked from 10 minutes after the start", () => {
  const visit = { status: "booked", startsAt: "2027-01-14T18:00:00Z" } as const;
  expect(canMarkNoShow(visit, "2027-01-14T18:09:59Z")).toBe(false);
  expect(canMarkNoShow(visit, "2027-01-14T18:10:00Z")).toBe(true);
  expect(canMarkNoShow({ ...visit, status: "checked_in" }, "2027-01-14T19:00:00Z")).toBe(false);
});

test("the refund is full until the cut-off, then follows the clinic's rule", () => {
  const visit = { priceCents: 6500, depositCents: 2000, startsAt: "2027-01-15T18:00:00Z" };
  const refund = (lateCancelRefund: "full" | "keep_deposit" | "none", now: string) =>
    refundCents(visit, { cancellationCutoffHours: 24, lateCancelRefund }, now);
  expect(refund("none", "2027-01-14T18:00:00Z")).toBe(6500);
  expect(refund("none", "2027-01-14T18:00:01Z")).toBe(0);
  expect(refund("keep_deposit", "2027-01-14T18:00:01Z")).toBe(4500);
  expect(refund("full", "2027-01-15T18:10:00Z")).toBe(6500);
});

test("blocked time over several days fills each of them", () => {
  const block = { startsAt: momentInZone("2027-01-18", "15:00", ZONE), endsAt: momentInZone("2027-01-21", "00:00", ZONE) };
  const on = (date: string) => minutesOnDate(block, date, ZONE);
  expect(on("2027-01-17")).toBeNull();
  expect(on("2027-01-18")).toEqual({ from: 15 * 60, to: 24 * 60 });
  expect(on("2027-01-19")).toEqual({ from: 0, to: 24 * 60 });
  expect(on("2027-01-21")).toBeNull();
});

test("hours on one day may touch but not overlap", () => {
  const row = { id: crypto.randomUUID(), mode: "any", locationId: PLACE };
  const problems = (...spans: [string, string][]) => {
    const monday = { hours: spans.map(([from, to]) => ({ ...row, from, to })) };
    const result = availabilitySchema.safeParse({ days: [monday, ...Array.from({ length: 6 }, () => ({ hours: [] }))] });
    return result.error?.issues.map(({ path, message }) => `${path.join(".")} ${message}`) ?? [];
  };
  expect(problems(["09:00", "12:00"], ["12:00", "15:00"])).toEqual([]);
  expect(problems(["09:00", "12:00"], ["11:59", "15:00"])).toEqual(["days.0.hours.1.from sameHours"]);
  expect(problems(["12:00", "09:00"])).toEqual(["days.0.hours.0.to endTime"]);
  expect(problems(["", ""])).toEqual(["days.0.hours.0.to endTime"]);
});

test("blocked time ends after it starts", () => {
  const values = { vetId: VET, firstDay: MONDAY, lastDay: MONDAY, isAllDay: true, from: "12:00", to: "09:00", reason: "" };
  const isValid = (changes: Partial<typeof values>) => blockTimeSchema.safeParse({ ...values, ...changes }).success;
  expect(isValid({})).toBe(true);
  expect(isValid({ isAllDay: false })).toBe(false);
  expect(isValid({ isAllDay: false, lastDay: "2027-01-19" })).toBe(true);
  // An emptied time is no moment, so nothing can be said about what it covers.
  expect(isValid({ isAllDay: false, lastDay: "2027-01-19", from: "" })).toBe(false);
  expect(isValid({ isAllDay: false, lastDay: "2027-01-19", to: "" })).toBe(false);
  expect(isValid({ lastDay: "2027-01-17" })).toBe(false);
  expect(isValid({ firstDay: "0202-01-18" })).toBe(false);
  expect(isValid({ lastDay: "9999-12-31" })).toBe(false);
});

test("the dummy schedule keeps its own rules", async () => {
  const [clinic, visits, availability, timeOff, services, vets, patients] = await Promise.all([
    getClinic(),
    getVisits(),
    getAvailability(),
    getTimeOff(),
    getServices(),
    getVets(),
    getPatients(),
  ]);
  const vetIds = vets.map(({ id }) => id);
  const locationIds = clinic.locations.map(({ id }) => id);
  for (const { vetId } of [...availability, ...timeOff]) expect(vetIds).toContain(vetId);
  for (const { locationId } of availability) expect(locationIds).toContain(locationId);

  // Its owner stopped sharing the records after booking.
  const isShared = ({ patientId }: Visit) => patients.some(({ id }) => id === patientId);
  expect(visits.filter((visit) => !isShared(visit)).map(({ pet, status }) => `${pet.name} ${status}`)).toEqual(["Whiskers booked"]);

  for (const visit of visits) {
    const service = services.find(({ id }) => id === visit.serviceId);
    const patient = patients.find(({ id }) => id === visit.patientId);
    expect(vetIds).toContain(visit.vetId);
    if (patient) expect(patient).toMatchObject({ name: visit.pet.name, owner: { fullName: visit.ownerName, timezone: visit.ownerTimezone } });
    expect(service?.mode).toBe(visit.mode);
    expect(Date.parse(visit.endsAt) - Date.parse(visit.startsAt)).toBe((service?.durationMin ?? 0) * 60_000);

    const time = timeInZone(visit.startsAt, clinic.timezone);
    const isWorking = availability.some(
      (rule) =>
        rule.vetId === visit.vetId &&
        rule.locationId === visit.locationId &&
        rule.weekday === weekdayOf(dateInZone(visit.startsAt, clinic.timezone)) &&
        ["any", visit.mode].includes(rule.mode) &&
        rule.from <= time &&
        time < rule.to,
    );
    expect(isWorking, `${visit.pet.name} at ${visit.startsAt}`).toBe(true);

    const withBuffer = { ...visit, endsAt: new Date(Date.parse(visit.endsAt) + (service?.bufferMin ?? 0) * 60_000).toISOString() };
    const inTheWay = visits.filter(
      (other) => other.id !== visit.id && other.vetId === visit.vetId && takesTime(other) && takesTime(visit) && other.startsAt >= visit.startsAt && overlaps(withBuffer, other),
    );
    expect(inTheWay.map(({ pet }) => pet.name)).toEqual([]);
  }
});

test("a screen gets only the visits it asks for", async () => {
  const names = async (filter: Parameters<typeof getVisits>[0]) => (await getVisits(filter)).map(({ pet }) => pet.name).sort();
  const willow = "30000000-0000-4000-8000-000000000013";
  expect(await names({ ids: [willow, null] })).toEqual(["Willow"]);
  expect(await names({ ids: [] })).toEqual([]);
  expect(await names({ patientIds: ["not a patient"] })).toEqual([]);
  expect(new Set((await getVisits({ statuses: ["checked_in"] })).map(({ status }) => status))).toEqual(new Set(["checked_in"]));
  const [visit] = await getVisits({ ids: [willow] });
  // A visit that runs past the moment is still in, one that ends on it is not.
  expect(await names({ ids: [willow], endsAfter: visit.startsAt })).toEqual(["Willow"]);
  expect(await names({ ids: [willow], endsAfter: visit.endsAt })).toEqual([]);
});

test("the calendar draws overlapping entries side by side, and the hours around them", () => {
  const column = (visits: Visit[], timeOff: Parameters<typeof columnContent>[1]["timeOff"] = [], date = MONDAY) => ({
    key: "",
    title: "",
    date,
    vetId: VET,
    isToday: false,
    ...columnContent({ date, vetId: VET }, { availability: [hours], visits, timeOff }, ZONE),
  });
  const lanes = (...spans: [string, string][]) =>
    column(spans.map(([from, to], index) => ({ ...visitAt(from, to), id: String(index) }))).entries.map(({ lane, lanes: of }) => `${lane + 1}/${of}`);
  expect(lanes(["09:00", "09:30"], ["09:30", "10:00"])).toEqual(["1/1", "1/1"]);
  expect(lanes(["09:00", "10:00"], ["09:30", "10:00"], ["10:00", "10:30"])).toEqual(["1/2", "2/2", "1/1"]);
  // 15 minutes are drawn taller than they are, so the next visit would cover the end.
  expect(lanes(["09:00", "09:15"], ["09:15", "09:45"])).toEqual(["1/2", "2/2"]);

  const block = (from: string, to: string) => ({ id: "b", vetId: VET, reason: "", startsAt: from, endsAt: to });
  const evening = block(momentInZone(MONDAY, "18:00", ZONE), momentInZone("2027-01-19", "00:30", ZONE));
  expect(shownHours([column([])])).toEqual({ from: 9 * 60, to: 11 * 60 });
  expect(shownHours([column([], [evening])])).toEqual({ from: 9 * 60, to: 19 * 60 });
  expect(shownHours([column([], [evening], "2027-01-19")])).toEqual({ from: 0, to: 60 });
  const dayOff = block(momentInZone("2027-01-19", "00:00", ZONE), momentInZone("2027-01-20", "00:00", ZONE));
  expect(shownHours([column([], [dayOff], "2027-01-19")])).toEqual({ from: 9 * 60, to: 17 * 60 });
});
