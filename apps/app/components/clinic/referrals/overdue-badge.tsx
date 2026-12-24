import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/shared/status-badge";
import type { Referral } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { daysWithoutUpdate, isOverdue } from "@/lib/clinic/referrals";

/** Marks a referral that waits for a next step for too long. */
export function OverdueBadge({
  referral,
  overdueDays,
  clinic: { now, timezone },
}: {
  referral: Referral;
  overdueDays: number;
  clinic: { now: string; timezone: string };
}) {
  const t = useTranslations("referrals");
  const today = dateInZone(now, timezone);
  if (!isOverdue(referral, overdueDays, today, timezone)) return null;
  return <StatusBadge tone="danger">{t("overdue", { days: daysWithoutUpdate(referral, today, timezone) })}</StatusBadge>;
}
