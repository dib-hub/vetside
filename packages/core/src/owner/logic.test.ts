import { describe, expect, test } from "vitest";
import * as l from "./logic";
import { accessSchema, consentsSchema, insuranceSchema, inviteSchema, itemSchema, locationSchema, petSchema, profileSchema, timezoneSchema } from "./schemas";

const now = Date.parse("2026-12-23T18:00:00Z");
const at = (ms: number) => new Date(now + ms).toISOString();

describe("pet status chip", () => {
  const due = (ms: number, status: "due" | "done" = "due") => ({ due_at: at(ms), status });
  test.each([
    ["nothing due", [], "up_to_date"],
    ["late by an hour, still today", [due(-3_600_000)], "due_soon"],
    ["exactly 30 days", [due(30 * l.DAY)], "due_soon"],
    ["31 days", [due(31 * l.DAY)], "up_to_date"],
    ["late but done", [due(-l.DAY, "done")], "up_to_date"],
    ["worst one wins", [due(l.DAY), due(-l.DAY)], "overdue"],
  ])("%s", (_, reminders, expected) => expect(l.petStatus(reminders, now, "UTC")).toBe(expected));
});

describe("the week on Home", () => {
  const LA = "America/Los_Angeles";
  const visit = (starts_at: string, id = starts_at) => ({ id, starts_at });
  const shown = (now: string, ...starts: string[]) => {
    const [days = [], ...rest] = l.weeksOf(starts.map((s) => visit(s)), Date.parse(now), LA);
    const later = rest.flat().flatMap((d) => d.visits);
    return { first: days[0]?.key, last: days[6]?.key, on: days.filter((d) => d.visits.length).map((d) => d.key), later: later.length };
  };
  test("seven calendar days, also when the clocks change", () => {
    expect(shown("2027-03-14T07:30:00Z", "2027-03-19T17:00:00Z", "2027-03-20T17:00:00Z")).toEqual({ first: "2027-03-13", last: "2027-03-19", on: ["2027-03-19"], later: 1 });
    expect(shown("2026-10-31T07:30:00Z", "2026-11-06T18:00:00Z")).toEqual({ first: "2026-10-31", last: "2026-11-06", on: ["2026-11-06"], later: 0 });
  });
  test("there are four weeks to look through, and more when a visit is further away", () => {
    const weeks = (start: string) => l.weeksOf([visit(start)], Date.parse("2026-12-28T18:00:00Z"), LA);
    expect(weeks("2026-12-30T18:00:00Z")).toHaveLength(4);
    expect(weeks("2027-02-01T18:00:00Z").findIndex((w) => w.some((d) => d.visits.length))).toBe(5);
    expect(weeks("2027-02-01T18:00:00Z")).toHaveLength(6);
    expect(weeks("2026-12-30T18:00:00Z")[1]?.[0]?.key).toBe("2027-01-04");
  });
  test("a visit still open after midnight stays on today", () => expect(shown("2026-12-24T08:05:00Z", "2026-12-24T07:45:00Z").on).toEqual(["2026-12-24"]));
  test("days are counted on the calendar, not in hours", () => {
    const evening = Date.parse("2026-12-25T05:00:00Z");
    expect(["2026-12-25T01:00:00Z", "2026-12-26T16:00:00Z", "2026-12-24T01:00:00Z"].map((d) => l.daysUntil(d, evening, LA))).toEqual([0, 2, -1]);
  });
  test("the visit that can be joined leads, not the one that has ended", () => {
    const exam = { mode: "in_person", status: "booked", starts_at: at(-40 * l.MINUTE), ends_at: at(-10 * l.MINUTE) } as const;
    const video = { mode: "video", status: "booked", starts_at: at(5 * l.MINUTE), ends_at: at(25 * l.MINUTE) } as const;
    expect(l.leadVisit([exam, video], now)).toBe(video);
    expect(l.leadVisit([exam], now)).toBe(exam);
    const ended = { ...video, starts_at: at(-30 * l.MINUTE), ends_at: at(-10 * l.MINUTE) };
    const starting = { ...exam, starts_at: at(0), ends_at: at(30 * l.MINUTE) };
    expect(l.leadVisit([ended, starting], now)).toBe(starting);
    expect(l.leadVisit([exam, ended], now)).toBe(ended);
  });
});

describe("joining a video visit", () => {
  const visit = { mode: "video", status: "booked", starts_at: at(0), ends_at: at(20 * l.MINUTE) } as const;
  test.each([
    ["10 min 1 sec before", -10 * l.MINUTE - 1000, false],
    ["exactly 10 min before", -10 * l.MINUTE, true],
    ["30 min after the end", 50 * l.MINUTE, true],
    ["later than that", 50 * l.MINUTE + 1000, false],
  ])("%s", (_, offset, open) => expect(l.canJoin(visit, now + offset)).toBe(open));
  test("a visit stays on the list exactly as long as its room is open", () => {
    expect([20, 50, 51].map((m) => l.isUpcoming(visit, now + m * l.MINUTE))).toEqual([true, true, false]);
    expect(l.isUpcoming({ ...visit, status: "cancelled" }, now)).toBe(false);
  });
  test("never for clinic, unpaid or cancelled visits", () => {
    expect(l.canJoin({ ...visit, mode: "in_person" }, now)).toBe(false);
    expect(l.canJoin({ ...visit, status: "pending_payment" }, now)).toBe(false);
    expect(l.canJoin({ ...visit, status: "cancelled" }, now)).toBe(false);
  });
});

test("changes stop at the clinic's cut-off", () => {
  const visit = { status: "booked", starts_at: at(24 * 60 * l.MINUTE) } as const;
  expect(l.canChange(visit, 24, now)).toBe(true);
  expect(l.canChange(visit, 24, now + 1000)).toBe(false);
});

test("age counts whole months and survives birthdays", () => {
  expect(l.age("2022-12-23", now)).toEqual({ years: 4, months: 0 });
  expect(l.age("2022-12-24", now)).toEqual({ years: 3, months: 11 });
  expect(l.age("2026-12-23", now)).toEqual({ years: 0, months: 0 });
  expect(l.age(l.birthDateFromAge(3, 5, now), now)).toEqual({ years: 3, months: 5 });
});

test("weight converts both ways", () => {
  expect(l.toKg(60.6, "lb")).toBe(27.49);
  expect(l.fromKg(27.5, "lb")).toBe(60.6);
  expect(l.toKg(4.2, "kg")).toBe(4.2);
});

test("a form that was left alone does not count as a new weight", () => {
  expect(l.sameWeight(27.5, l.toKg(60.6, "lb"), "lb")).toBe(true);
  expect(l.sameWeight(4.25, 4.3, "kg")).toBe(true);
  expect(l.sameWeight(27.5, l.toKg(61, "lb"), "lb")).toBe(false);
  expect(l.sameWeight(0.12, 0.14, "kg")).toBe(false);
});

test("a weight in a record needs a real number and a unit", () => {
  expect(l.weightInKg({ value: "60", unit: "LB" })).toBe(27.22);
  expect([{ value: "60" }, { value: "", unit: "kg" }, { value: "60 lb", unit: "lb" }, { value: "0", unit: "kg" }, { value: "150", unit: "kg" }].map(l.weightInKg)).toEqual([null, null, null, null, null]);
  const item = { kind: "weight", name: "Weight", date: "2026-01-10", value: "60", unit: "lb", dose: "", frequency: "" };
  const problem = (change: object) => itemSchema.safeParse({ ...item, ...change }).error?.issues.map((i) => i.path[0]);
  expect(problem({})).toBe(undefined);
  expect(problem({ unit: "" })).toEqual(["unit"]);
  expect(problem({ value: "" })).toEqual(["value"]);
  expect(problem({ kind: "lab", unit: "mg/dL" })).toBe(undefined);
});

test("a record item can't be dated in the future or 40 years ago", () => {
  const day = (offset: number) => new Date(Date.now() + offset * l.DAY).toISOString().slice(0, 10);
  const item = { kind: "medicine", name: "Carprofen", date: day(-10), value: "", unit: "", dose: "", frequency: "" };
  const problem = (change: object) => itemSchema.safeParse({ ...item, ...change }).error?.issues.map((i) => [i.path[0], i.message]);
  expect([day(0), day(1), day(-39 * 365)].map((date) => problem({ date }))).toEqual([undefined, undefined, undefined]);
  expect([day(2), "2062-01-05", day(-41 * 366)].map((date) => problem({ date }))).toEqual(Array(3).fill([["date", "dob"]]));
  expect([undefined, "", day(-10), day(0)].map((ended_on) => problem({ ended_on }))).toEqual([undefined, undefined, undefined, undefined]);
  expect(problem({ ended_on: day(5) })).toEqual([["ended_on", "not_future"]]);
  expect(problem({ ended_on: day(-11) })).toEqual([["ended_on", "after_start"]]);
  expect(problem({ ended_on: "soon" })?.[0]).toEqual(["ended_on", "date"]);
});

test("the newest weight is the last one saved on the latest day", () => {
  const weight = (value: string, date: string, change: object = {}) => ({ kind: "weight" as const, confirmed: true, date, data: { value, unit: "kg" }, ...change });
  const items = [weight("20", "2026-03-01"), weight("9", "2026-01-01"), weight("21", "2026-03-01"), weight("30", "2026-04-01", { confirmed: false }), weight("31", "2026-05-01", { kind: "lab" }), weight("heavy", "2026-06-01")];
  expect(l.weightHistory(items).map((w) => w.kg)).toEqual([9, 20, 21]);
});

test("a weight is shown in the owner's unit when it can be", () => {
  expect(l.weightIn({ name: "Weight", value: "27.67", unit: "kg" }, "lb")).toEqual({ name: "Weight", value: "61", unit: "lb" });
  expect(l.weightIn({ value: "12.25", unit: "KG" }, "kg")).toEqual({ value: "12.25", unit: "KG" });
  expect(l.weightIn({ value: "2 stone" }, "lb")).toEqual({ value: "2 stone" });
});

test("only confirmed items that are not the clinic's can be corrected", () => {
  expect(([["upload", true], ["owner", true], ["clinic", true], ["upload", false]] as const).map(([source, confirmed]) => l.isOwnItem({ source, confirmed }))).toEqual([true, true, false, false]);
});

test("the day a pet died lies between its birth and today", () => {
  const problem = (day: string, dob: string | null = "2020-05-01") => l.deathDayProblem(day, dob, "2026-12-28");
  expect([problem("2026-12-28"), problem("2020-05-01"), problem("1990-01-01", null)]).toEqual([null, null, null]);
  expect([problem(""), problem("2026-12-29"), problem("2020-04-30")]).toEqual(["date", "not_future", "before_birth"]);
});

test("insurance needs both the company and the policy number", () => {
  expect(insuranceSchema.safeParse({ provider: "Figwood", policy_number: " " }).error?.issues.map((i) => i.path[0])).toEqual(["policy_number"]);
  expect(insuranceSchema.safeParse({ provider: "", policy_number: "FW-1" }).error?.issues.map((i) => i.path[0])).toEqual(["provider"]);
});

test.each([
  ["(619) 555-0100", "+16195550100"],
  ["1 619 555 0100", "+16195550100"],
  ["+44 20 7946 0000", "+442079460000"],
  ["555-0100", null],
])("phone %s", (input, expected) => expect(l.toE164(input)).toBe(expected));

test("phone numbers read naturally and survive a round trip", () => {
  expect(l.showPhone("+16195550100")).toBe("(619) 555-0100");
  expect(l.showPhone("+442079460000")).toBe("+442079460000");
  expect(l.toE164(l.showPhone("+16195550100"))).toBe("+16195550100");
});

test("files are recognised by content, not by name", () => {
  const bytes = (...b: number[]) => new Uint8Array(b);
  expect(l.sniffFile(new TextEncoder().encode("%PDF-1.7"))).toBe("application/pdf");
  expect(l.sniffFile(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
  expect(l.sniffFile(new TextEncoder().encode("RIFF1234WEBP"))).toBe("image/webp");
  expect(l.sniffFile(new TextEncoder().encode("RIFF1234WAVE"))).toBe(null);
  expect(l.sniffFile(new TextEncoder().encode("<svg onload=x>"))).toBe(null);
  expect(l.sniffFile(bytes())).toBe(null);
});

test("time zones", () => {
  expect(l.zonesDiffer(at(0), "America/Los_Angeles", "America/Phoenix")).toBe(true);
  expect(l.zonesDiffer("2026-07-01T18:00:00Z", "America/Los_Angeles", "America/Phoenix")).toBe(false);
  expect(l.dayKey("2026-12-24T05:00:00Z", "America/Los_Angeles")).toBe("2026-12-23");
  expect(new Date(l.zonedTime("2026-12-31", 23, 59, "America/Los_Angeles")).toISOString()).toBe("2027-01-01T07:59:00.000Z");
  expect(["America/Phoenix", "Mars/Olympus", ""].map((tz) => timezoneSchema.parse(tz))).toEqual(["America/Phoenix", "UTC", "UTC"]);
});

test("calendar file escapes text and uses UTC", () => {
  const ics = l.icsFile({ id: "v1", title: "Olive, video; visit", location: "Line 1\nLine 2", starts_at: at(0), ends_at: at(l.MINUTE) }, now);
  expect(ics).toContain("SUMMARY:Olive\\, video\\; visit\r\n");
  expect(ics).toContain("LOCATION:Line 1\\nLine 2");
  expect(ics).toContain("DTSTART:20261223T180000Z");
  // After a move the new file has to win over the one already in the calendar.
  const moved = l.icsFile({ id: "v1", title: "Olive", location: "", starts_at: at(l.DAY), ends_at: at(l.DAY) }, now + l.MINUTE);
  const sequence = (file: string) => Number(/SEQUENCE:(\d+)/.exec(file)?.[1]);
  expect(sequence(moved)).toBeGreaterThan(sequence(ics));
  expect(moved).toContain("UID:v1");
});

describe("pet form", () => {
  const form = {
    name: " Olive ", species: "dog", breed: "", sex: "female", neutered: "yes", birth: "date", dob: "2022-05-01",
    age_years: "", age_months: "", weight: "60.6", weight_unit: "lb", microchip: "",
  };
  const errorAt = (change: object) => petSchema.safeParse({ ...form, ...change }).error?.issues[0]?.path[0];

  test("stores kilograms and trims the name", () => {
    expect(petSchema.parse(form)).toMatchObject({ name: "Olive", weight_kg: 27.49, neutered: true, breed: null });
  });
  test.each([
    ["name of 41 letters", { name: "a".repeat(41) }, "name"],
    ["blank name", { name: "  " }, "name"],
    ["born in the future", { dob: "2999-01-01" }, "dob"],
    ["older than 40", { dob: "1950-01-01" }, "dob"],
    ["zero weight", { weight: "0" }, "weight"],
    ["150 kg", { weight: "150", weight_unit: "kg" }, "weight"],
    ["weight that is not a number", { weight: "abc" }, "weight"],
    ["8-digit microchip", { microchip: "12345678" }, "microchip"],
    ["12 months", { birth: "age", age_months: "12" }, "age_years"],
  ])("rejects %s", (_, change, field) => expect(errorAt(change)).toBe(field));
  test("unknown age and weight are fine", () => {
    expect(petSchema.parse({ ...form, dob: "", weight: "" })).toMatchObject({ dob: null, weight_kg: null });
  });
});

test("profile cleans the email and phone", () => {
  const profile = { full_name: "Maya", email: " Maya@Example.com ", phone: "(619) 555-0100", address: "", country: "US", subdivision: "US-CA", emergency_contact: "", weight_unit: "lb", locale: "en-US", timezone: "Europe/London" };
  expect(profileSchema.parse(profile)).toMatchObject({ email: "maya@example.com", phone: "+16195550100", address: null, timezone: "Europe/London" });
  expect(profileSchema.safeParse({ ...profile, phone: "123" }).success).toBe(false);
  expect(profileSchema.safeParse({ ...profile, locale: "xx" }).success).toBe(false);
});

test("a place needs its state where the country has them, and drops it where it does not", () => {
  const place = { full_name: "Maya", country: "US", subdivision: "" };
  expect(locationSchema.safeParse(place).error?.issues[0]?.path).toEqual(["subdivision"]);
  expect(locationSchema.safeParse({ ...place, subdivision: "CA-ON" }).success).toBe(false);
  expect(locationSchema.parse({ ...place, country: "FR", subdivision: "US-CA" }).subdivision).toBe(null);
});

test("the required consents cannot be skipped", () => {
  expect(consentsSchema.safeParse([]).success).toBe(false);
  expect(consentsSchema.safeParse(["records_share", "telemedicine"]).success).toBe(false);
  expect(consentsSchema.safeParse(["telemedicine", "ai_notice"]).success).toBe(false);
  expect(consentsSchema.safeParse(["telemedicine", "ai_notice", "terms"]).success).toBe(true);
});

test("a sitter invite needs a last day that is not over", () => {
  const day = (offset: number) => new Date(Date.now() + offset * l.DAY).toISOString().slice(0, 10);
  expect(inviteSchema.safeParse({ email: "a@b.co", role: "sitter", expires_at: day(0) }).success).toBe(true);
  expect(inviteSchema.safeParse({ email: "a@b.co", role: "sitter", expires_at: day(-3) }).success).toBe(false);
  expect(inviteSchema.safeParse({ email: "a@b.co", role: "sitter", expires_at: "20266-12-31" }).success).toBe(false);
  expect(inviteSchema.safeParse({ email: "a@b.co", role: "sitter", expires_at: "" }).success).toBe(false);
  expect(inviteSchema.safeParse({ email: "a@b.co", role: "sitter", expires_at: "2999-01-01" }).success).toBe(true);
  expect(inviteSchema.safeParse({ email: "a@b.co", role: "co_owner", expires_at: "" }).success).toBe(true);
});

test("changing a member needs a last day only for a sitter", () => {
  expect(accessSchema.safeParse({ role: "sitter", expires_at: "" }).error?.issues[0]?.path).toEqual(["expires_at"]);
  expect(accessSchema.safeParse({ role: "sitter", expires_at: "2999-01-01" }).success).toBe(true);
  expect(accessSchema.safeParse({ role: "co_owner", expires_at: "" }).success).toBe(true);
  expect(accessSchema.safeParse({ role: "owner", expires_at: "" }).success).toBe(false);
});

test("an estimate can be accepted for 30 days, counted where the owner lives", () => {
  const now = Date.parse("2026-12-31T20:00:00Z");
  expect(l.estimateExpired("2026-12-01T09:00:00Z", now, "America/Los_Angeles")).toBe(false);
  expect(l.estimateExpired("2026-12-01T07:00:00Z", now, "America/Los_Angeles")).toBe(true); // still 30 November there
});
