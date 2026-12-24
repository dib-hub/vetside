import { useFormatter, useTranslations } from "next-intl";
import type { Clinic, Service, Visit } from "@/lib/clinic/data";
import type { Option } from "./filter";

/** When, where, who and why. Holds nothing clinical beyond the reason, so every role may see it. */
export function VisitFacts({
  visit,
  vets,
  services,
  clinic,
}: {
  visit: Visit;
  vets: Option[];
  services: Service[];
  clinic: Pick<Clinic, "timezone" | "locations">;
}) {
  const t = useTranslations();
  const format = useFormatter();
  // Not dateTimeRange: Node and browsers put different spaces around its dash.
  const range = (timeZone: string) =>
    t("calendar.visit.range", {
      from: format.dateTime(new Date(visit.startsAt), { hour: "numeric", minute: "2-digit", timeZone }),
      to: format.dateTime(new Date(visit.endsAt), { hour: "numeric", minute: "2-digit", timeZone, timeZoneName: "short" }),
    });

  const facts = [
    { key: "time", text: range(clinic.timezone) },
    ...(visit.mode === "video" && visit.ownerTimezone !== clinic.timezone
      ? [{ key: "ownerTime" as const, text: range(visit.ownerTimezone) }]
      : []),
    { key: "service", text: services.find(({ id }) => id === visit.serviceId)?.name },
    { key: "mode", text: t(`visitMode.${visit.mode}`) },
    { key: "vet", text: vets.find(({ id }) => id === visit.vetId)?.name },
    { key: "location", text: clinic.locations.find(({ id }) => id === visit.locationId)?.name },
    { key: "owner", text: visit.ownerName },
    { key: "reason", text: visit.reason },
  ] as const;

  return (
    <dl className="divide-y divide-border border-y border-border text-sm">
      {facts.map(({ key, text }) => (
        <div key={key} className="flex justify-between gap-6 py-2">
          <dt className="shrink-0 text-muted-foreground">{t(`calendar.visit.${key}`)}</dt>
          <dd className="min-w-0 text-right wrap-break-word tabular-nums">{text}</dd>
        </div>
      ))}
    </dl>
  );
}
