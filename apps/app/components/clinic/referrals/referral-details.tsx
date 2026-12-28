"use client";

import type { Status } from "@repo/core";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { REFERRAL_TONE, StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Referral } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { lastStep, linkWorksUntil, needsNote, nextStage } from "@/lib/clinic/referrals";
import { cn } from "@/lib/utils";
import type { Option } from "../filter";
import { ReadOnlyNote, useReadOnly } from "../read-only";
import { ScreenHeader } from "../screen-header";
import { SidePanel } from "../side-panel";
import { useTabList } from "../tab-data";
import { OverdueBadge } from "./overdue-badge";
import { StageForm } from "./stage-form";
import { useOverdueDays } from "./use-overdue-days";

const HISTORY_TITLE_ID = "history-title";
const LINK =
  "-my-3 inline-flex min-h-11 items-center rounded-sm font-medium text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground";

/** The words for a step. Closing a referral is the same in every case. */
const stepKey = (direction: Referral["direction"], stage: Exclude<Status<"referral">, "sent">) =>
  stage === "closed" ? ("close" as const) : (`${direction}.${stage}` as const);

export function ReferralDetails({
  id,
  saved,
  staff,
  viewerId,
  clinic,
  overdueDays: savedDays,
  canManage,
  children,
}: {
  id: string;
  /** Empty for a referral that was made in this tab. */
  saved: Referral[];
  staff: Option[];
  viewerId: string;
  clinic: { now: string; timezone: string };
  overdueDays: number;
  canManage: boolean;
  /** Shown when there is no such referral. */
  children: React.ReactNode;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const isNew = useSearchParams().has("new");
  const isReadOnly = useReadOnly();
  const createdMessage = useRef<HTMLParagraphElement>(null);
  const [referrals, saveReferral] = useTabList("referrals", saved);
  const [overdueDays] = useOverdueDays(savedDays);
  const [openStage, setOpenStage] = useState<Exclude<Status<"referral">, "sent"> | null>(null);
  const [wasMoved, setWasMoved] = useState(false);
  const referral = referrals.find((item) => item.id === id);

  useEffect(() => {
    if (isNew) createdMessage.current?.focus();
  }, [isNew]);

  if (!referral) return children;

  const { direction, pet, records, history } = referral;
  const other = referral.clinic.name;
  const { status } = lastStep(referral);
  const next = nextStage(referral);
  const today = dateInZone(clinic.now, clinic.timezone);
  const worksUntil = linkWorksUntil(referral, clinic.timezone);
  const day = (date: string) => format.dateTime(new Date(date), { dateStyle: "medium", timeZone: "UTC" });
  // Only our own referrals are ours to close, and that can be done early.
  const canCloseEarly = direction === "outgoing" && next !== null && next !== "closed";

  function move(note: string) {
    if (!referral || !openStage) return;
    saveReferral({ ...referral, history: [...history, { status: openStage, at: clinic.now, byId: viewerId, note }] });
    setOpenStage(null);
    setWasMoved(true);
  }

  const facts = [
    {
      key: "pet",
      value: (
        <>
          {referral.patientId ? (
            <Link href={`/clinic/patients/${referral.patientId}`} className={LINK}>
              {pet.name}
            </Link>
          ) : (
            <span className="block">{pet.name}</span>
          )}
          <span className="block text-muted-foreground">
            {t("patients.petDetails", { species: t(`species.${pet.species}`), breed: pet.breed })}
          </span>
          {!referral.patientId && (
            <span className="block text-muted-foreground">{t("referrals.detail.notPatient", { pet: pet.name })}</span>
          )}
        </>
      ),
    },
    { key: "owner", value: referral.ownerName },
    {
      key: "clinic",
      value: (
        <>
          <span className="block">{other}</span>
          <a href={`mailto:${referral.clinic.email}`} className={cn(LINK, "max-w-full")}>
            <span className="min-w-0 wrap-anywhere">{referral.clinic.email}</span>
          </a>
        </>
      ),
    },
    { key: "urgency", value: t(`referrals.urgency.${referral.urgency}`) },
    { key: "reason", value: referral.reason },
    ...(referral.visitId
      ? [
          {
            key: "visit" as const,
            value: (
              <Link href={`/clinic/visits/${referral.visitId}`} className={LINK}>
                {t("referrals.detail.openVisit")}
              </Link>
            ),
          },
        ]
      : []),
  ] as const;

  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <div className="flex flex-col gap-3">
        <ScreenHeader
          title={t("referrals.detail.title", { pet: pet.name })}
          about={t(direction === "outgoing" ? "referrals.to" : "referrals.from", { clinic: other })}
          back={{
            href: direction === "outgoing" ? "/clinic/referrals" : "/clinic/referrals?tab=incoming",
            label: t("console.screens.referrals"),
          }}
        />
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone={REFERRAL_TONE[status]}>{t(`status.referral.${status}`)}</StatusBadge>
          <OverdueBadge referral={referral} overdueDays={overdueDays} clinic={clinic} />
        </div>
        {isNew && (
          <p
            ref={createdMessage}
            tabIndex={-1}
            className="max-w-prose rounded-md border border-border bg-card p-4 text-card-foreground outline-none"
          >
            {t("referrals.detail.created", { clinic: other })}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-4">
        {status !== "closed" && (
          <p className="max-w-prose">
            {t(direction === "outgoing" ? "referrals.detail.whoOutgoing" : "referrals.detail.whoIncoming", { clinic: other })}
            {!canManage && !isReadOnly && ` ${t("referrals.detail.readOnly")}`}
          </p>
        )}
        {isReadOnly && <ReadOnlyNote />}
        {canManage && next && next !== "sent" && (
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setOpenStage(next)}>{t(`referrals.steps.${stepKey(direction, next)}.action`)}</Button>
            {canCloseEarly && (
              <Button variant="outline" onClick={() => setOpenStage("closed")}>
                {t("referrals.steps.close.action")}
              </Button>
            )}
          </div>
        )}
        {status === "report_back" && !next && <p>{t("referrals.detail.waiting", { clinic: other })}</p>}
        <p role="status" className="text-sm empty:sr-only">
          {wasMoved && t("referrals.detail.saved", { stage: t(`status.referral.${status}`) })}
        </p>
      </div>

      <div className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-2">
        <section aria-labelledby="facts-title" className="flex min-w-0 flex-col gap-3">
          <h2 id="facts-title" className="font-display text-xl">
            {t("referrals.detail.facts")}
          </h2>
          <dl className="divide-y divide-border border-y border-border text-sm">
            {facts.map(({ key, value }) => (
              <div key={key} className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[7rem_minmax(0,1fr)]">
                <dt className="text-muted-foreground">{t(`referrals.detail.${key}`)}</dt>
                <dd className="min-w-0 wrap-break-word whitespace-pre-line">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="records-title" className="flex min-w-0 flex-col gap-3">
          <h2 id="records-title" className="font-display text-xl">
            {t("referrals.detail.records")}
          </h2>
          {records.length === 0 ? (
            <p className="text-sm">{t("referrals.detail.noRecords")}</p>
          ) : (
            <>
              <ul className="divide-y divide-border border-y border-border text-sm">
                {records.map(({ kind, name, date }) => (
                  <li key={`${kind} ${name} ${date}`} className="py-3 wrap-break-word tabular-nums">
                    <span className="block font-medium">{name}</span>
                    <span className="block text-muted-foreground">
                      {t("referrals.form.recordHint", { kind: t(`patients.kinds.${kind}`), date: day(date) })}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-sm">
                {t(worksUntil >= today ? "referrals.detail.linkWorks" : "referrals.detail.linkStopped", { date: day(worksUntil) })}
              </p>
            </>
          )}
        </section>
      </div>

      <section aria-labelledby={HISTORY_TITLE_ID} className="flex flex-col gap-3">
        <h2 id={HISTORY_TITLE_ID} tabIndex={-1} className="scroll-mt-20 font-display text-xl outline-none">
          {t("referrals.detail.history")}
        </h2>
        <ol className="divide-y divide-border border-y border-border text-sm">
          {history.toReversed().map(({ status: stage, at, byId, note }) => (
            <li key={stage} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[14rem_minmax(0,1fr)]">
              <time dateTime={at} className="font-mono text-muted-foreground">
                {format.dateTime(new Date(at), {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  timeZone: clinic.timezone,
                  timeZoneName: "short",
                })}
              </time>
              <div className="min-w-0 wrap-break-word">
                <p className="font-medium">{t(`status.referral.${stage}`)}</p>
                <p className="text-muted-foreground">
                  {byId
                    ? t("referrals.detail.byStaff", { name: staff.find((person) => person.id === byId)?.name ?? "" })
                    : direction === "outgoing"
                      ? t("referrals.detail.byClinic", { clinic: other })
                      : other}
                </p>
                {note && <p className="max-w-prose whitespace-pre-line">{note}</p>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      {openStage && (
        <SidePanel
          title={t(`referrals.steps.${stepKey(direction, openStage)}.action`)}
          about={t(`referrals.steps.${stepKey(direction, openStage)}.about`)}
          isOpen
          onClose={() => setOpenStage(null)}
          focusAfter={HISTORY_TITLE_ID}
        >
          <StageForm
            label={t(`referrals.steps.${stepKey(direction, openStage)}.note`)}
            saveLabel={t(`referrals.steps.${stepKey(direction, openStage)}.action`)}
            isRequired={needsNote(referral, openStage)}
            onSave={move}
          />
        </SidePanel>
      )}
    </div>
  );
}
