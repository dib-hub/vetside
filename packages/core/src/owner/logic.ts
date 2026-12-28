import type { RecordItemKind, Status, VisitMode } from "../index";
import type { ValidationKey } from "../validation";

type Visit = { mode: VisitMode; status: Status<"visit">; starts_at: string; ends_at: string };

export const MINUTE = 60_000;
export const DAY = 86_400_000;
export const LOW_CONFIDENCE = 0.8;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_FILES = 10;
export const MAX_MESSAGE_PHOTOS = 5;

/** An estimate can be accepted for 30 days. */
export const estimateExpired = (createdAt: string, now: number, timeZone: string) => daysUntil(createdAt, now, timeZone) < -30;

export type DueState = "overdue" | "due_soon" | "up_to_date";

/** Calendar days from today to a moment, as its owner's calendar counts them. 0 is today. */
export const daysUntil = (iso: string, now: number, timeZone: string) =>
  (Date.parse(dayKey(iso, timeZone)) - Date.parse(dayKey(new Date(now).toISOString(), timeZone))) / DAY;

/** Something due today is not late until tomorrow. */
export function dueState(dueAt: string, now: number, timeZone: string): DueState {
  const days = daysUntil(dueAt, now, timeZone);
  if (days < 0) return "overdue";
  return days <= 30 ? "due_soon" : "up_to_date";
}

/** The chip on a pet card: the worst state of its open reminders. Snoozing does not hide it. */
export function petStatus(reminders: { due_at: string; status: "due" | "done" }[], now: number, timeZone: string): DueState {
  const states = reminders.filter((r) => r.status === "due").map((r) => dueState(r.due_at, now, timeZone));
  return states.includes("overdue") ? "overdue" : states.includes("due_soon") ? "due_soon" : "up_to_date";
}

const ACTIVE: Status<"visit">[] = ["booked", "checked_in", "in_progress"];
/** Video rooms close 30 minutes after the end, so a late or dropped call can still be joined. */
const closed = (v: Pick<Visit, "ends_at">, now: number) => now > Date.parse(v.ends_at) + 30 * MINUTE;
/** Still ahead or going on. A visit counts until its room closes. */
export const isUpcoming = (v: Pick<Visit, "status" | "ends_at">, now: number) => (v.status === "pending_payment" || ACTIVE.includes(v.status)) && !closed(v, now);

/** The questions for the vet can be answered and changed until the visit starts. */
export const canAnswer = (v: Pick<Visit, "status" | "starts_at">, now: number) => (v.status === "pending_payment" || v.status === "booked") && now < Date.parse(v.starts_at);

/** Video rooms open 10 minutes before the start. */
export const canJoin = (v: Visit, now: number) =>
  v.mode === "video" && ACTIVE.includes(v.status) && now >= Date.parse(v.starts_at) - 10 * MINUTE && !closed(v, now);

/** Open visits on their day, a week at a time, starting today: four weeks, or more when a visit is further away. One that began yesterday and is still open counts as today. */
export function weeksOf<V extends Pick<Visit, "starts_at">>(visits: V[], now: number, timeZone: string) {
  const today = Date.parse(dayKey(new Date(now).toISOString(), timeZone));
  const away = visits.map((v) => Math.max(0, daysUntil(v.starts_at, now, timeZone)));
  const weeks = Math.max(4, ...away.map((d) => Math.floor(d / 7) + 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => ({ key: new Date(today + (w * 7 + d) * DAY).toISOString().slice(0, 10), visits: visits.filter((_, i) => away[i] === w * 7 + d) })),
  );
}

/** The visit to show first today. One that has ended only leads when nothing else is left, even while its room is still open. */
export const leadVisit = <V extends Visit>(visits: V[], now: number): V | undefined =>
{
  const left = visits.filter((v) => Date.parse(v.ends_at) > now);
  return left.find((v) => canJoin(v, now)) ?? left[0] ?? visits.find((v) => canJoin(v, now)) ?? visits[0];
};

/** Owners can cancel or move a visit until the clinic's cut-off. */
export function canChange(v: Pick<Visit, "status" | "starts_at">, cutoffHours: number, now: number) {
  return v.status === "booked" && now <= Date.parse(v.starts_at) - cutoffHours * 60 * MINUTE;
}

export function age(dob: string, now: number) {
  const birth = new Date(dob);
  const today = new Date(now);
  let months = (today.getUTCFullYear() - birth.getUTCFullYear()) * 12 + today.getUTCMonth() - birth.getUTCMonth();
  if (today.getUTCDate() < birth.getUTCDate()) months -= 1;
  return { years: Math.floor(months / 12), months: Math.max(0, months % 12) };
}

export function birthDateFromAge(years: number, months: number, now: number) {
  const today = new Date(now);
  // Day 1 avoids dates that do not exist, such as 31 February.
  return new Date(Date.UTC(today.getUTCFullYear() - years, today.getUTCMonth() - months, 1)).toISOString().slice(0, 10);
}

const LB_PER_KG = 2.2046226218;
export const toKg = (value: number, unit: "kg" | "lb") =>
  Math.round((unit === "lb" ? value / LB_PER_KG : value) * 100) / 100;
export const fromKg = (kg: number, unit: "kg" | "lb") =>
  Math.round((unit === "lb" ? kg * LB_PER_KG : kg) * 10) / 10;

/** Showing a saved weight and reading it back rounds it a little. True when that is the only difference. */
export const sameWeight = (savedKg: number, sentKg: number, unit: "kg" | "lb") => sentKg === toKg(fromKg(savedKg, unit), unit);

/** A weight typed or read into a record, in kilograms. Null when the number or unit cannot be a pet's weight. */
export function weightInKg({ value, unit }: { value?: string; unit?: string }) {
  const u = unit?.trim().toLowerCase();
  if (u !== "kg" && u !== "lb") return null;
  const kg = toKg(Number(value), u);
  return kg > 0 && kg < 150 ? kg : null;
}

/** A weight in the owner's unit. One that can't be converted stays as it was written. */
export function weightIn<D extends { value?: string; unit?: string }>(data: D, unit: "kg" | "lb"): D {
  const kg = weightInKg(data);
  return kg === null || data.unit?.trim().toLowerCase() === unit ? data : { ...data, value: String(fromKg(kg, unit)), unit };
}

/** Confirmed weights, oldest first. On the same day, the one saved last comes last. */
export const weightHistory = <I extends { kind: RecordItemKind; confirmed: boolean; date: string; data: { value?: string; unit?: string } }>(items: I[]) =>
  items.filter((i) => i.kind === "weight" && i.confirmed).flatMap((item) => {
    const kg = weightInKg(item.data);
    return kg === null ? [] : [{ item, date: item.date, kg }];
  }).sort((a, b) => a.date.localeCompare(b.date));

/** Owners correct what they confirmed or typed. What the clinic wrote stays the clinic's. */
export const isOwnItem = (i: { source: "upload" | "clinic" | "owner"; confirmed: boolean }) => i.confirmed && i.source !== "clinic";

/** What is wrong with the day a pet died, if anything. Days are written YYYY-MM-DD, `today` in the owner's time zone. */
export function deathDayProblem(day: string, dob: string | null, today: string): ValidationKey | null {
  if (!day) return "date";
  if (day > today) return "not_future";
  return dob && day < dob ? "before_birth" : null;
}

/** Phone numbers are stored as +<country><number>. A 10-digit number is read as US or Canada. */
export function toE164(input: string) {
  const digits = input.replace(/\D/g, "");
  if (input.trim().startsWith("+")) return `+${digits}`;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}

/** US and Canadian numbers in their usual form; others stay international. */
export const showPhone = (e164: string) => e164.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");

/** Reads the first bytes, because a file's name can lie about what it is. */
export function sniffFile(bytes: Uint8Array) {
  const starts = (signature: number[], at = 0) => signature.every((b, i) => bytes[at + i] === b);
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

export function zonesDiffer(iso: string, a: string, b: string) {
  const wall = (timeZone: string) =>
    new Date(iso).toLocaleString("en-US", { timeZone, dateStyle: "short", timeStyle: "short" });
  return wall(a) !== wall(b);
}

/** The calendar day a moment falls on in a time zone, as YYYY-MM-DD. */
export const dayKey = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });

/** The moment a wall-clock time happens in a time zone. */
export function zonedTime(day: string, hour: number, minute: number, timeZone: string) {
  const guess = Date.parse(`${day}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00Z`);
  const wall = new Date(guess).toLocaleString("sv-SE", { timeZone });
  return guess * 2 - Date.parse(`${wall.replace(" ", "T")}Z`);
}

const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
const icsTime = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");

/** `madeAt` tells a calendar which of two files for the same visit is newer. */
export function icsFile(e: { id: string; title: string; location: string; starts_at: string; ends_at: string }, madeAt: number) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Vetside//Owner app//EN",
    "BEGIN:VEVENT",
    `UID:${e.id}`,
    `DTSTAMP:${icsTime(new Date(madeAt).toISOString())}`,
    `SEQUENCE:${Math.floor(madeAt / MINUTE)}`,
    `DTSTART:${icsTime(e.starts_at)}`,
    `DTEND:${icsTime(e.ends_at)}`,
    `SUMMARY:${icsText(e.title)}`,
    `LOCATION:${icsText(e.location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
