"use client";

import { useTranslations } from "next-intl";
import { StatusBadge, VISIT_TONE } from "@/components/shared/status-badge";
import type { Clinic, Service, Visit } from "@/lib/clinic/data";
import type { Option } from "../filter";
import { useVisit } from "../schedule-context";
import { ScreenHeader } from "../screen-header";
import { VisitFacts } from "../visit-facts";

/** The visit without anything clinical: for roles without medical records, and for a pet whose records are not shared. */
export function BookingOnly({
  visit: saved,
  vets,
  services,
  clinic,
  payment,
  isShared,
}: {
  visit: Visit;
  vets: Option[];
  services: Service[];
  clinic: Pick<Clinic, "timezone" | "locations">;
  /** Only for roles that manage payments. */
  payment?: React.ReactNode;
  /** The owner shares the records with this clinic. */
  isShared: boolean;
}) {
  const t = useTranslations();
  const [visit] = useVisit(saved);
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <ScreenHeader
          title={t("visit.title", { pet: visit.pet.name })}
          back={{ href: "/clinic", label: t("console.screens.today") }}
        />
        <StatusBadge tone={VISIT_TONE[visit.status]}>{t(`status.visit.${visit.status}`)}</StatusBadge>
      </div>
      <VisitFacts visit={visit} vets={vets} services={services} clinic={clinic} />
      {payment}
      <p className="text-sm text-muted-foreground">{t(isShared ? "patients.clinical.hidden" : "visit.notShared")}</p>
    </div>
  );
}
