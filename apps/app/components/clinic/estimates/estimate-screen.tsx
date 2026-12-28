"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { ESTIMATE_TONE, StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Clinic, Estimate, FollowUp, Service } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { estimateStatus, estimateTotal, validUntil } from "@/lib/clinic/estimates";
import { isOpen } from "@/lib/clinic/follow-ups";
import type { Option } from "../filter";
import { ScreenHeader } from "../screen-header";
import { useTabList } from "../tab-data";
import { EstimateForm } from "./estimate-form";
import { PaymentPlans } from "./payment-plans";
import { useMoney } from "../use-money";

/** One estimate: a form while it is a draft, and after that what was sent and what came of it. */
export function EstimateScreen({
  id,
  estimates: savedEstimates,
  followUps: savedFollowUps,
  services,
  staff,
  clinic,
  canWrite,
  canSend,
  children,
}: {
  id: string;
  estimates: Estimate[];
  /** Left out when this person may not see them. */
  followUps?: FollowUp[];
  services: Service[];
  staff: Option[];
  clinic: Pick<Clinic, "now" | "timezone" | "settings">;
  canWrite: boolean;
  canSend: boolean;
  /** Shown when neither the clinic nor this tab has the estimate. */
  children: React.ReactNode;
}) {
  const t = useTranslations("estimates");
  const tStatus = useTranslations("status.estimate");
  const [estimates, save] = useTabList("estimates", savedEstimates);
  const [followUps] = useTabList("follow-ups", savedFollowUps ?? []);
  const [wasSent, setWasSent] = useState(false);
  const statusLine = useRef<HTMLDivElement>(null);
  const estimate = estimates.find((item) => item.id === id);

  // The button that sent or saved it is gone, so the focus goes to what became of it.
  useEffect(() => {
    if (wasSent || window.location.hash === "#status") statusLine.current?.focus();
  }, [wasSent]);

  if (!estimate) return children;

  const { petName, ownerName, visitId, patientId } = estimate;
  const status = estimateStatus(estimate, dateInZone(clinic.now, clinic.timezone), clinic.timezone);
  const followUp = savedFollowUps && followUps.find((item) => item.estimateId === id);
  const isEditable = canWrite && status === "draft";

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <ScreenHeader
        title={t("title", { pet: petName })}
        back={
          visitId
            ? { href: `/clinic/visits/${visitId}`, label: t("backToVisit", { pet: petName }) }
            : { href: `/clinic/patients/${patientId}`, label: t("backToPatient", { pet: petName }) }
        }
      />
      <div ref={statusLine} id="status" tabIndex={-1} className="flex max-w-prose flex-col items-start gap-2 outline-none">
        <StatusBadge tone={ESTIMATE_TONE[status]}>{tStatus(status)}</StatusBadge>
        <p>
          <WhatHappened estimate={estimate} status={status} timeZone={clinic.timezone} />
        </p>
        <p className="text-sm text-muted-foreground">
          {t("createdBy", { name: staff.find((member) => member.id === estimate.createdById)?.name ?? "" })}
        </p>
      </div>
      {isEditable ? (
        <EstimateForm
          estimate={estimate}
          services={services}
          planLinks={clinic.settings.paymentPlanLinks}
          onSave={(draft) => save({ ...estimate, ...draft })}
          onSend={
            canSend
              ? (draft) => {
                  save({ ...estimate, ...draft, status: "sent", sentAt: clinic.now });
                  setWasSent(true);
                }
              : undefined
          }
        />
      ) : (
        <>
          <EstimateLines estimate={estimate} />
          <PaymentPlans links={clinic.settings.paymentPlanLinks} ownerName={ownerName} />
          <div className="flex flex-wrap gap-3 empty:hidden">
            {followUp && isOpen(followUp) && (
              <Button asChild>
                <Link href={`/clinic/follow-ups#follow-up-${followUp.id}`}>{t("followUp")}</Link>
              </Button>
            )}
            {canWrite && (status === "declined" || status === "expired") && (
              <Button asChild variant="outline">
                <Link href={`/clinic/estimates/new?patient=${patientId}`}>{t("again")}</Link>
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function WhatHappened({
  estimate: { ownerName, sentAt, answeredAt, declinedReason },
  status,
  timeZone,
}: {
  estimate: Estimate;
  status: Estimate["status"];
  timeZone: string;
}) {
  const t = useTranslations("estimates");
  const format = useFormatter();
  const day = (at: string) => format.dateTime(new Date(at), { dateStyle: "medium", timeZone });
  if (!sentAt) return t("happened.draft", { owner: ownerName });
  const until = format.dateTime(new Date(validUntil(sentAt, timeZone)), { dateStyle: "medium", timeZone: "UTC" });
  if (status === "expired") return t("happened.expired", { owner: ownerName, sent: day(sentAt), until });
  if (!answeredAt) return t("happened.sent", { owner: ownerName, date: day(sentAt), until });
  const answer = { owner: ownerName, date: day(answeredAt) };
  if (declinedReason) return t("happened.declined", { ...answer, reason: t(`reasons.${declinedReason}`) });
  return t("happened.accepted", answer);
}

function EstimateLines({ estimate: { lines, depositCents, currency } }: { estimate: Estimate }) {
  const t = useTranslations("estimates");
  const money = useMoney();
  return (
    <section aria-labelledby="estimate-lines-title">
      <h2 id="estimate-lines-title" className="mb-2 font-display text-xl">
        {t("form.lines")}
      </h2>
      <ul className="divide-y divide-border border-y border-border">
        {lines.map((line) => (
          <li key={line.id} className="flex items-baseline justify-between gap-4 py-3">
            <span className="min-w-0">
              <span className="block wrap-break-word">{line.description}</span>
              <span className="block text-sm text-muted-foreground tabular-nums">
                {t("each", { quantity: line.quantity, price: money(line.priceCents, currency) })}
              </span>
            </span>
            <span className="tabular-nums">{money(estimateTotal([line]), currency)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 flex flex-col gap-1 tabular-nums">
        <div className="flex items-baseline justify-between gap-4 text-xl font-medium">
          <dt>{t("total")}</dt>
          <dd>{money(estimateTotal(lines), currency)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 text-muted-foreground">
          <dt>{t("deposit")}</dt>
          <dd>{depositCents > 0 ? money(depositCents, currency) : t("depositNone")}</dd>
        </div>
      </dl>
    </section>
  );
}
