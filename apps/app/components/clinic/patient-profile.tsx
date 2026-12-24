import { MailIcon, PhoneIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { StatusBadge } from "@/components/shared/status-badge";
import type { Patient } from "@/lib/clinic/data";
import { monthsBetween } from "@/lib/clinic/dates";
import { formatPhone } from "@/lib/clinic/phone";

const CONSENT_KINDS = ["records_share", "telemedicine_terms", "ai_processing"] as const;
const LINK =
  "-mx-2 inline-flex min-h-11 max-w-full items-center gap-2 rounded-sm px-2 text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground";

/** Who the pet is, whose it is and what the owner agreed to. Holds nothing clinical, so every role may see it. */
export function PatientProfile({ patient, today }: { patient: Patient; today: string }) {
  const t = useTranslations("patients");
  const regions = useTranslations("regions");
  const format = useFormatter();
  const day = (date: string) => format.dateTime(new Date(date), { dateStyle: "medium", timeZone: "UTC" });
  const { sex, neutered, bornOn, deceasedOn, weightKg, microchip, region, owner } = patient;
  const sexGroup = neutered === null ? "sexes" : neutered ? "neutered" : "intact";

  const facts = [
    { label: t("profile.sex"), text: t(`profile.${sexGroup}.${sex}`) },
    { label: t("profile.born"), text: bornOn ? day(bornOn) : t("profile.unknown"), extra: !deceasedOn && bornOn && <Age bornOn={bornOn} today={today} /> },
    ...(deceasedOn ? [{ label: t("profile.died"), text: day(deceasedOn) }] : []),
    { label: t("profile.weight"), text: format.number(weightKg, { style: "unit", unit: "kilogram", maximumFractionDigits: 2 }) },
    { label: t("profile.microchip"), text: microchip ? <span className="font-mono">{microchip}</span> : t("noMicrochip") },
    { label: t("profile.region"), text: regions(region) },
  ];

  return (
    <div className="grid gap-8 text-sm sm:grid-cols-2 xl:grid-cols-1">
      <section aria-labelledby="profile-title">
        <h2 id="profile-title" className="mb-2 font-display text-xl">
          {t("profile.title")}
        </h2>
        <dl className="divide-y divide-border border-y border-border">
          {facts.map(({ label, text, extra }) => (
            <div key={label} className="flex justify-between gap-4 py-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right tabular-nums">
                {text}
                {extra}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="flex flex-col gap-8">
        <section aria-labelledby="owner-title">
          <h2 id="owner-title" className="mb-2 font-display text-xl">
            {t("owner.title")}
          </h2>
          <p className="font-medium wrap-break-word">{owner.fullName}</p>
          <p>
            <a href={`tel:${owner.phone}`} className={LINK}>
              <PhoneIcon aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
              <span className="tabular-nums">{formatPhone(owner.phone)}</span>
            </a>
          </p>
          <p>
            <a href={`mailto:${owner.email}`} className={LINK}>
              <MailIcon aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
              <span className="min-w-0 wrap-anywhere">{owner.email}</span>
            </a>
          </p>
        </section>

        <section aria-labelledby="consents-title">
          <h2 id="consents-title" className="mb-2 font-display text-xl">
            {t("consents.title")}
          </h2>
          <dl className="divide-y divide-border border-y border-border">
            {CONSENT_KINDS.map((kind) => {
              const consent = patient.consents.find((item) => item.kind === kind);
              return (
                <div key={kind} className="flex flex-col gap-1 py-2">
                  <dt>{t(`consents.${kind}`)}</dt>
                  <dd>
                    {!consent ? (
                      <StatusBadge tone="neutral">{t("consents.notGiven")}</StatusBadge>
                    ) : consent.revokedOn ? (
                      <StatusBadge tone="attention">{t("consents.withdrawn", { date: day(consent.revokedOn) })}</StatusBadge>
                    ) : (
                      <StatusBadge tone="good">{t("consents.given", { date: day(consent.grantedOn) })}</StatusBadge>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      </div>
    </div>
  );
}

function Age({ bornOn, today }: { bornOn: string; today: string }) {
  const t = useTranslations("patients.profile");
  const months = monthsBetween(bornOn, today);
  return (
    <span className="block text-muted-foreground">
      {months < 12 ? t("ageMonths", { count: months }) : t("ageYears", { count: Math.floor(months / 12) })}
    </span>
  );
}
