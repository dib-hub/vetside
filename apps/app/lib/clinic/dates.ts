/** The calendar date, such as "2027-01-14", at that moment in the time zone. */
export function dateInZone(at: string, timeZone: string): string {
  // Swedish formats dates the ISO way.
  return new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short" }).format(new Date(at));
}
