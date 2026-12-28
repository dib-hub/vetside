const DAY_MS = 86_400_000;

// Making a formatter is slow, and one week in the calendar needs hundreds of conversions.
const formatters = new Map<string, Intl.DateTimeFormat>();

/** What a clock in the time zone shows, such as "2027-01-14 10:35:00". */
function clockInZone(at: string | number, timeZone: string): string {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    // Swedish formats dates the ISO way.
    formatter = new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short", timeStyle: "medium" });
    formatters.set(timeZone, formatter);
  }
  return formatter.format(new Date(at));
}

/** The calendar date, such as "2027-01-14", at that moment in the time zone. */
export function dateInZone(at: string, timeZone: string): string {
  return clockInZone(at, timeZone).slice(0, 10);
}

/** Days from one date to another. Both are dates such as "2027-01-14". */
export function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / DAY_MS;
}

/** Whole months from one date to another, such as a pet's age. */
export function monthsBetween(from: string, to: string): number {
  const [fromYear, fromMonth] = from.split("-").map(Number);
  const [toYear, toMonth] = to.split("-").map(Number);
  const months = (toYear - fromYear) * 12 + toMonth - fromMonth;
  return addMonths(from, months) > to ? months - 1 : months;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The same day some months later, or the last day of that month when it is shorter. */
export function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/** 0 for Monday to 6 for Sunday, the order of the opening hours. */
export function weekdayOf(date: string): number {
  return (new Date(date).getUTCDay() + 6) % 7;
}

/** The time of day, such as "09:30", at that moment in the time zone. */
export function timeInZone(at: string, timeZone: string): string {
  return clockInZone(at, timeZone).slice(11, 16);
}

/** The moment a clock in the time zone shows this date and time. */
export function momentInZone(date: string, time: string, timeZone: string): string {
  const wanted = Date.parse(`${date}T${time}Z`);
  const zoneOffset = (at: number) => Date.parse(`${clockInZone(at, timeZone).replace(" ", "T")}Z`) - at;
  // The first offset can be from the other side of a clock change, so it is looked up again at the result.
  return new Date(wanted - zoneOffset(wanted - zoneOffset(wanted))).toISOString();
}

/** Minutes after midnight of a time such as "09:30". */
export function minutesOf(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function timeOfMinutes(minutes: number): string {
  return [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, "0")).join(":");
}
