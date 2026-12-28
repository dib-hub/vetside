"use client";

import { useFormatter, useTranslations } from "next-intl";
import { ESTIMATE_TONE, StatusBadge } from "@/components/shared/status-badge";
import type { Clinic, Estimate } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { estimateStatus, estimateTotal } from "@/lib/clinic/estimates";
import { RowLink } from "../row-link";
import { useTabList } from "../tab-data";
import { useMoney } from "../use-money";

/** The estimates of one pet, the newest first. Shows nothing when there are none. */
export function EstimateList({
  patientId,
  petName,
  estimates: saved,
  clinic: { now, timezone },
}: {
  patientId: string;
  petName: string;
  estimates: Estimate[];
  clinic: Pick<Clinic, "now" | "timezone">;
}) {
  const t = useTranslations("estimates.list");
  const tStatus = useTranslations("status.estimate");
  const format = useFormatter();
  const money = useMoney();
  const [all] = useTabList("estimates", saved);
  // A draft was not sent yet, so it comes first.
  const sentAt = (estimate: Estimate) => estimate.sentAt ?? now;
  const estimates = all
    .filter((estimate) => estimate.patientId === patientId)
    .sort((a, b) => Date.parse(sentAt(b)) - Date.parse(sentAt(a)));
  if (estimates.length === 0) return null;

  return (
    <section aria-labelledby="estimate-list-title">
      <h2 id="estimate-list-title" className="mb-2 font-display text-xl">
        {t("title", { pet: petName })}
      </h2>
      <ul className="divide-y divide-border border-y border-border">
        {estimates.map((estimate) => {
          const status = estimateStatus(estimate, dateInZone(now, timezone), timezone);
          const at = estimate.answeredAt ?? sentAt(estimate);
          return (
            <li key={estimate.id}>
              <RowLink
                href={`/clinic/estimates/${estimate.id}`}
                title={money(estimateTotal(estimate.lines), estimate.currency)}
                about={t("row", {
                  status,
                  date: format.dateTime(new Date(at), { dateStyle: "medium", timeZone: timezone }),
                })}
              >
                <StatusBadge tone={ESTIMATE_TONE[status]}>{tStatus(status)}</StatusBadge>
              </RowLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
