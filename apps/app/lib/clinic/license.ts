import { daysBetween } from "./dates";

const EXPIRING_WITHIN_DAYS = 30;

/** A licence is good through its last day. `today` and `expiresOn` are dates such as "2027-01-14". */
export function licenseStatus(expiresOn: string, today: string) {
  const daysLeft = daysBetween(today, expiresOn);
  if (daysLeft < 0) return "expired";
  return daysLeft <= EXPIRING_WITHIN_DAYS ? "expiring" : "valid";
}
