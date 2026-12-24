const EXPIRING_WITHIN_DAYS = 30;
const DAY_MS = 86_400_000;

/** A licence is good through its last day. `today` and `expiresOn` are dates such as "2027-01-14". */
export function licenseStatus(expiresOn: string, today: string) {
  const daysLeft = (Date.parse(expiresOn) - Date.parse(today)) / DAY_MS;
  if (daysLeft < 0) return "expired";
  return daysLeft <= EXPIRING_WITHIN_DAYS ? "expiring" : "valid";
}
