"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { StatusBadge, VISIT_TONE } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { SheetClose } from "@/components/ui/sheet";
import type { Clinic, Service, Visit } from "@/lib/clinic/data";
import { canMarkNoShow } from "@/lib/clinic/schedule";
import type { Option } from "../filter";
import { EndVisitButton } from "../end-visit-button";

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
  const format = useFormatter();
  const isVideo = visit.mode === "video";
  const range = (timeZone: string) =>
    format.dateTimeRange(new Date(visit.startsAt), new Date(visit.endsAt), {
      hour: "numeric",
      minute: "2-digit",
      timeZone,
      timeZoneName: "short",
    });

  const facts = [
    { key: "time", text: range(clinic.timezone) },
    ...(isVideo && visit.ownerTimezone !== clinic.timezone ? [{ key: "ownerTime" as const, text: range(visit.ownerTimezone) }] : []),
    { key: "service", text: services.find(({ id }) => id === visit.serviceId)?.name },
    { key: "mode", text: t(`visitMode.${visit.mode}`) },
    { key: "vet", text: vets.find(({ id }) => id === visit.vetId)?.name },
    { key: "location", text: clinic.locations.find(({ id }) => id === visit.locationId)?.name },
    { key: "owner", text: visit.ownerName },
    { key: "reason", text: visit.reason },
  ] as const;
  const canChange = canManage && visit.status === "booked";
  const isLate = canNoShow && canMarkNoShow(visit, clinic.now);

  return (
    <>
      <StatusBadge tone={VISIT_TONE[visit.status]}>{t(`status.visit.${visit.status}`)}</StatusBadge>
      <dl className="divide-y divide-border border-y border-border text-sm">
        {facts.map(({ key, text }) => (
          <div key={key} className="flex justify-between gap-6 py-2">
            <dt className="shrink-0 text-muted-foreground">{t(`calendar.visit.${key}`)}</dt>
            <dd className="min-w-0 text-right wrap-break-word tabular-nums">{text}</dd>
          </div>
        ))}
      </dl>
      <SheetClose asChild>
        <Link
          href={`/clinic/patients/${visit.patientId}`}
          className="-mx-2 inline-flex min-h-11 w-fit items-center rounded-sm px-2 text-sm font-medium text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
        >
          {t("calendar.visit.openPatient")}
        </Link>
      </SheetClose>
      {(canChange || isLate) && (
        <div className="flex flex-wrap gap-3">
          {canChange && <Button onClick={onMove}>{t("calendar.visit.move")}</Button>}
          {canChange && (
            <EndVisitButton visit={visit} as="cancelled" services={services} clinic={clinic} onConfirm={() => onEnd("cancelled")} />
          )}
          {isLate && (
            <EndVisitButton visit={visit} as="no_show" services={services} clinic={clinic} onConfirm={() => onEnd("no_show")} />
          )}
        </div>
      )}
    </>
  );
}
