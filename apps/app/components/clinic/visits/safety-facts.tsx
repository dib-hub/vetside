"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

export type Safety = { allergies: string[]; unconfirmedAllergies: string[]; weightKg: number };

/** What nobody should prescribe without seeing. Stands beside the work, because the patient's own column can be out of sight. */
export function SafetyFacts({
  safety: { allergies, unconfirmedAllergies, weightKg },
  intakeAllergies,
  isIntakeApproved,
}: {
  safety: Safety;
  intakeAllergies: string[];
  isIntakeApproved: boolean;
}) {
  const t = useTranslations("visit.plan");
  const format = useFormatter();
  // The owner may have named an allergy in the intake that the record does not have.
  const newAllergies = intakeAllergies.filter(
    (allergy) => !allergies.some((known) => allergy.trim().toLowerCase() === known.trim().toLowerCase()),
  );
  const known = isIntakeApproved ? [...allergies, ...newAllergies] : allergies;
  return (
    <div className="flex gap-3 rounded-lg border border-border bg-card p-3 text-sm text-card-foreground">
      <TriangleAlertIcon aria-hidden strokeWidth={1.5} className="mt-0.5 size-4 shrink-0 text-warning-foreground" />
      <ul className="flex min-w-0 flex-col gap-1 wrap-break-word">
        <li className="font-medium">
          {known.length > 0 ? t("allergies", { names: format.list(known) }) : t("noAllergies")}
        </li>
        {!isIntakeApproved && newAllergies.length > 0 && <li>{t("intakeAllergies", { names: format.list(newAllergies) })}</li>}
        {unconfirmedAllergies.length > 0 && (
          <li>{t("unconfirmedAllergies", { names: format.list(unconfirmedAllergies) })}</li>
        )}
        <li className="tabular-nums">
          {t("weight", {
            weight: format.number(weightKg, { style: "unit", unit: "kilogram", maximumFractionDigits: 2 }),
          })}
        </li>
      </ul>
    </div>
  );
}
