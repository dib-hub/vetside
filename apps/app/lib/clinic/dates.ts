const DAY_MS = 86_400_000;

/** The calendar date, such as "2027-01-14", at that moment in the time zone. */
export function dateInZone(at: string, timeZone: string): string {
  // Swedish formats dates the ISO way.
  return new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short" }).format(new Date(at));
}

/** Days from one date to another. Both are dates such as "2027-01-14". */
export function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / DAY_MS;
}

/** Whole months from one date to another, such as a pet's age. */
export function monthsBetween(from: string, to: string): number {
  const [fromYear, fromMonth, fromDay] = from.split("-").map(Number);
  const [toYear, toMonth, toDay] = to.split("-").map(Number);
  return (toYear - fromYear) * 12 + toMonth - fromMonth - (toDay < fromDay ? 1 : 0);
}
