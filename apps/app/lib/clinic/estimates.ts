import type { Status } from "@repo/core";
import type { Estimate, EstimateLine } from "./data";
import { addDays, dateInZone } from "./dates";

/** Why an owner said "not now" (spec page 4). */
export const DECLINE_REASONS = ["cost", "timing", "second_opinion", "other"] as const;

const VALID_DAYS = 30;

export const estimateTotal = (lines: Pick<EstimateLine, "quantity" | "priceCents">[]) =>
  lines.reduce((total, { quantity, priceCents }) => total + quantity * priceCents, 0);

/** The last day the owner can accept an estimate that was sent at this moment. */
export const validUntil = (sentAt: string, timeZone: string) => addDays(dateInZone(sentAt, timeZone), VALID_DAYS);

/** The status today. An estimate that nobody answered in time has expired, also before the nightly job says so. */
export function estimateStatus(
  { status, sentAt }: Pick<Estimate, "status" | "sentAt">,
  today: string,
  timeZone: string,
): Status<"estimate"> {
  return status === "sent" && sentAt && validUntil(sentAt, timeZone) < today ? "expired" : status;
}
