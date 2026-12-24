"use client";

import { useFormatter, useTranslations } from "next-intl";
import { FOLLOW_UP_TONE, REFERRAL_TONE, StatusBadge, VISIT_TONE } from "@/components/shared/status-badge";
import type { Clinic, Estimate, FollowUp, Referral, VcprEvent, Visit } from "@/lib/clinic/data";
import { estimateTotal } from "@/lib/clinic/estimates";
import { isOpen } from "@/lib/clinic/follow-ups";
import { byAttention, lastStep } from "@/lib/clinic/referrals";
import type { ReminderData } from "@/lib/clinic/reminder-data";
import { reminderQueue } from "@/lib/clinic/reminders";
import { EstimateList } from "./estimates/estimate-list";
import { useMoney } from "./estimates/use-money";
import type { Option } from "./filter";
import { RowLink } from "./row-link";
import { useVisits } from "./schedule-context";
import { useTabList } from "./tab-data";
import { useExams } from "./visit-files";
import { useStartTime } from "./visit-time";
import { VcprCard } from "./visits/vcpr-card";

/** The relationship of one patient, with the exams recorded in this tab. */
export function PatientVcpr({
  patientId,
  exams: saved,
  ...card
}: { patientId: string; exams: VcprEvent[] } & Omit<React.ComponentProps<typeof VcprCard>, "events" | "onRecordExam">) {
  const [exams] = useExams(patientId, saved);
  return <VcprCard events={exams} {...card} />;
}

/** Everything the team did and planned for one patient. A list this person may not see is left out by the page. */
export function PatientActivity({
  patient,
  visits,
  services,
  vets,
  estimates,
  followUps,
  referrals,
  reminders,
  clinic,
}: {
  patient: { id: string; name: string };
  visits: Visit[];
  services: Option[];
  vets: Option[];
  estimates: Estimate[];
  followUps?: FollowUp[];
  referrals?: Referral[];
  reminders?: Pick<ReminderData, "protocols" | "reminders" | "pets">;
  clinic: Pick<Clinic, "now" | "timezone">;
}) {
  return (
    <div className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-2">
      <Visits patientId={patient.id} visits={visits} services={services} vets={vets} timeZone={clinic.timezone} />
      <EstimateList patientId={patient.id} petName={patient.name} estimates={estimates} clinic={clinic} />
      {followUps && <FollowUps patientId={patient.id} followUps={followUps} estimates={estimates} />}
      {referrals && <Referrals patientId={patient.id} referrals={referrals} timeZone={clinic.timezone} />}
      {reminders && <Reminders {...reminders} now={clinic.now} />}
    </div>
  );
}

function Visits({
  patientId,
  visits: saved,
  services,
  vets,
  timeZone,
}: {
  patientId: string;
  visits: Visit[];
  services: Option[];
  vets: Option[];
  timeZone: string;
}) {
  const t = useTranslations();
  const startTime = useStartTime();
  const [all] = useVisits(saved);
  const visits = all.filter((visit) => visit.patientId === patientId).reverse();
  const nameOf = (options: Option[], id: string) => options.find((option) => option.id === id)?.name ?? "";

  return (
    <Section id="visits" title={t("patients.activity.visits")}>
      {visits.length === 0 && <li className="px-2 py-3 text-muted-foreground">{t("patients.activity.noVisits")}</li>}
      {visits.map((visit) => (
        <li key={visit.id}>
          <RowLink
            href={`/clinic/visits/${visit.id}`}
            title={startTime(visit, timeZone, true, true)}
            about={t("patients.activity.visitAbout", {
              service: nameOf(services, visit.serviceId),
              vet: nameOf(vets, visit.vetId),
            })}
          >
            <StatusBadge tone={VISIT_TONE[visit.status]}>{t(`status.visit.${visit.status}`)}</StatusBadge>
          </RowLink>
        </li>
      ))}
    </Section>
  );
}

function FollowUps({
  patientId,
  followUps: savedFollowUps,
  estimates: savedEstimates,
}: {
  patientId: string;
  followUps: FollowUp[];
  estimates: Estimate[];
}) {
  const t = useTranslations();
  const format = useFormatter();
  const money = useMoney();
  const [all] = useTabList("follow-ups", savedFollowUps);
  const [estimates] = useTabList("estimates", savedEstimates);
  const followUps = all
    .filter((followUp) => followUp.patientId === patientId)
    .sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)));
  if (followUps.length === 0) return null;

  return (
    <Section id="follow-ups" title={t("console.screens.follow-ups")}>
      {followUps.map((followUp) => {
        const { id, estimateId, stage, nextActionOn } = followUp;
        const estimate = estimates.find((item) => item.id === estimateId);
        if (!estimate) return null;
        return (
          <li key={id}>
            <RowLink
              // The board leaves out what was closed in an earlier month.
              href={isOpen(followUp) ? `/clinic/follow-ups#follow-up-${id}` : `/clinic/estimates/${estimateId}`}
              title={money(estimateTotal(estimate.lines), estimate.currency)}
              about={
                nextActionOn && isOpen(followUp)
                  ? t("followUps.card.next", {
                      date: format.dateTime(new Date(nextActionOn), { month: "short", day: "numeric", timeZone: "UTC" }),
                    })
                  : estimate.declinedReason
                    ? t("followUps.card.reason", { reason: t(`estimates.reasons.${estimate.declinedReason}`) })
                    : ""
              }
            >
              <StatusBadge tone={FOLLOW_UP_TONE[stage]}>{t(`status.followUp.${stage}`)}</StatusBadge>
            </RowLink>
          </li>
        );
      })}
    </Section>
  );
}

function Referrals({ patientId, referrals: saved, timeZone }: { patientId: string; referrals: Referral[]; timeZone: string }) {
  const t = useTranslations();
  const format = useFormatter();
  const [all] = useTabList("referrals", saved);
  const referrals = all.filter((referral) => referral.patientId === patientId).sort(byAttention);
  if (referrals.length === 0) return null;

  return (
    <Section id="referrals" title={t("console.screens.referrals")}>
      {referrals.map((referral) => {
        const { status, at } = lastStep(referral);
        return (
          <li key={referral.id}>
            <RowLink
              href={`/clinic/referrals/${referral.id}`}
              title={t(referral.direction === "outgoing" ? "referrals.to" : "referrals.from", { clinic: referral.clinic.name })}
              about={t("referrals.lastUpdate", { date: format.dateTime(new Date(at), { dateStyle: "medium", timeZone }) })}
            >
              <StatusBadge tone={REFERRAL_TONE[status]}>{t(`status.referral.${status}`)}</StatusBadge>
            </RowLink>
          </li>
        );
      })}
    </Section>
  );
}

function Reminders({
  protocols: savedProtocols,
  reminders: savedReminders,
  pets,
  now,
}: Pick<ReminderData, "protocols" | "reminders" | "pets"> & { now: string }) {
  const t = useTranslations("patients.activity");
  const format = useFormatter();
  const [protocols] = useTabList("protocols", savedProtocols);
  const [reminders] = useTabList("reminders", savedReminders);
  const queue = reminderQueue(protocols, pets, reminders, now);
  if (queue.length === 0) return null;

  return (
    <Section id="reminders" title={t("reminders")}>
      {queue.map(({ protocolId, dueAt, timeZone }) => (
        <li key={`${protocolId} ${dueAt}`}>
          <RowLink
            href={`/clinic/reminders/${protocolId}`}
            title={protocols.find(({ id }) => id === protocolId)?.name ?? ""}
            about={format.dateTime(new Date(dueAt), {
              weekday: "short",
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
              timeZone,
              timeZoneName: "short",
            })}
          />
        </li>
      ))}
    </Section>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`patient-${id}-title`} className="min-w-0">
      <h2 id={`patient-${id}-title`} className="mb-2 font-display text-xl">
        {title}
      </h2>
      <ul className="divide-y divide-border border-y border-border">{children}</ul>
    </section>
  );
}
