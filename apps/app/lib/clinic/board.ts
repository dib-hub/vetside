import type { Visit } from "./data";
import { dateInZone } from "./dates";

export const BOARD_COLUMNS = ["upcoming", "waiting", "in_progress", "needs_approval", "done"] as const;
export type BoardColumn = (typeof BOARD_COLUMNS)[number];

/** Today's visits, and older ones whose summary was drafted but never reached the owner. */
export function isForToday(
  { startsAt, ownerSummaryStatus }: Pick<Visit, "startsAt" | "ownerSummaryStatus">,
  today: string,
  timeZone: string,
): boolean {
  const day = dateInZone(startsAt, timeZone);
  return day === today || (day < today && ownerSummaryStatus !== null && ownerSummaryStatus !== "sent");
}

/** Which Today column a visit belongs in, or null when it is not part of the day's work. */
export function boardColumn(
  visit: Pick<Visit, "status" | "intakeStatus" | "ownerSummaryStatus">,
): BoardColumn | null {
  switch (visit.status) {
    case "booked":
      return visit.intakeStatus === "summary_ready" ? "needs_approval" : "upcoming";
    // A waiting owner stays in the waiting room even when the intake still needs approval.
    case "checked_in":
      return "waiting";
    case "in_progress":
      return "in_progress";
    case "completed":
      return visit.ownerSummaryStatus === "sent" ? "done" : "needs_approval";
    case "no_show":
      return "done";
    case "pending_payment":
    case "cancelled":
    case "expired":
      return null;
  }
}
