"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { StatusBadge, VISIT_TONE } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { SheetClose } from "@/components/ui/sheet";
import type { Clinic, Service, Visit } from "@/lib/clinic/data";
import { canCancel, canMarkNoShow } from "@/lib/clinic/schedule";
import type { Option } from "../filter";
import { EndVisitButton } from "../end-visit-button";
import { VisitFacts } from "../visit-facts";

/** One visit from the calendar, with what this person may do to it. */
export function VisitDetails({
  visit,
  vets,
  services,
  clinic,
  canManage,
  canNoShow,
  onMove,
  onEnd,
}: {
  visit: Visit;
  vets: Option[];
  services: Service[];
  clinic: Pick<Clinic, "now" | "timezone" | "locations" | "settings">;
  canManage: boolean;
  canNoShow: boolean;
  onMove: () => void;
  onEnd: (status: "cancelled" | "no_show") => void;
}) {
  const t = useTranslations();
  const isMovable = canManage && visit.status === "booked";
  const isCancellable = canManage && canCancel(visit);
  const isLate = canNoShow && canMarkNoShow(visit, clinic.now);

  return (
    <>
      <StatusBadge tone={VISIT_TONE[visit.status]}>{t(`status.visit.${visit.status}`)}</StatusBadge>
      <VisitFacts visit={visit} vets={vets} services={services} clinic={clinic} />
      <div className="flex flex-wrap gap-x-4">
        {(["visits", "patients"] as const).map((screen) => (
          <SheetClose key={screen} asChild>
            <Link
              href={`/clinic/${screen}/${screen === "visits" ? visit.id : visit.patientId}`}
              className="-mx-2 inline-flex min-h-11 w-fit items-center rounded-sm px-2 text-sm font-medium text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
            >
              {t(screen === "visits" ? "calendar.visit.openVisit" : "calendar.visit.openPatient")}
            </Link>
          </SheetClose>
        ))}
      </div>
      {(isCancellable || isLate) && (
        <div className="flex flex-wrap gap-3">
          {isMovable && <Button onClick={onMove}>{t("calendar.visit.move")}</Button>}
          {isCancellable && (
            <EndVisitButton visit={visit} as="cancelled" clinic={clinic} onConfirm={() => onEnd("cancelled")} />
          )}
          {isLate && <EndVisitButton visit={visit} as="no_show" clinic={clinic} onConfirm={() => onEnd("no_show")} />}
        </div>
      )}
    </>
  );
}
