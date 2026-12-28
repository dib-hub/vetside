"use client";

import { SparklesIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { FieldError } from "@/components/shared/form-fields";
import { OWNER_SUMMARY_TONE, StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { OwnerSummary as Summary, Plan, Visit, VisitNote } from "@/lib/clinic/data";
import { ApprovalStamp } from "../approval-stamp";
import { LISTS, OwnerSummaryForm } from "./owner-summary-form";
import { MedicineList } from "./plan-view";
import { useBlocker } from "./use-blocker";

/** What the owner gets after the visit. Only a vet drafts, changes and sends it. */
export function OwnerSummary({
  visit,
  note,
  plan,
  hasAiConsent,
  canApprove,
  planBlocker,
  approvedBy,
  timeZone,
  onDraft,
  onSend,
}: {
  visit: Visit;
  note: VisitNote | null;
  plan: Plan | null;
  hasAiConsent: boolean;
  canApprove: boolean;
  /** What is wrong with the plan, since the summary repeats it. */
  planBlocker: string | null;
  approvedBy: string;
  timeZone: string;
  onDraft: (summary: Summary) => void;
  onSend: (summary: Summary) => void;
}) {
  const t = useTranslations("visit.summary");
  const tStatus = useTranslations("status.ownerSummary");
  const format = useFormatter();
  const heading = useRef<HTMLHeadingElement>(null);
  const blocker = useBlocker(planBlocker ?? (note?.body.trim() ? null : t("needsNotes")));
  const [wasSentNow, setWasSentNow] = useState(false);
  const summary = note?.ownerSummary ?? null;
  const status = visit.ownerSummaryStatus;
  const state = summary ? status : "none";

  // The button or form that was used is replaced, so the focus stays with the summary.
  const lastState = useRef(state);
  useEffect(() => {
    if (lastState.current !== state) heading.current?.focus();
    lastState.current = state;
  }, [state]);

  // shortcut: fills the draft from the notes and the plan, call the owner_summary AI task when it exists.
  function draft() {
    if (blocker.isBlocked() || !note) return;
    onDraft({
      headline: "",
      whatWeFound: hasAiConsent ? note.body.trim() : "",
      whatToDo: [],
      watchFor: plan?.watchFor ?? [],
      nextSteps: [],
    });
  }

  // The draft got the signs of the plan once. One that was added since would never reach the owner.
  const missingSigns = summary && status !== "sent" ? (plan?.watchFor ?? []).filter((sign) => !summary.watchFor.includes(sign)) : [];

  // Never copied into the draft, so the owner cannot get an older version of the plan.
  const fromPlan = (
    <div className="flex flex-col gap-2 text-sm">
      <h3 className="font-medium">{t("medicines")}</h3>
      {plan && plan.medicines.length > 0 ? <MedicineList medicines={plan.medicines} /> : <p>{t("noMedicines")}</p>}
      {plan?.nextCheckOn && (
        <>
          <h3 className="mt-2 font-medium">{t("nextCheck")}</h3>
          <p>{format.dateTime(new Date(plan.nextCheckOn), { dateStyle: "long", timeZone: "UTC" })}</p>
        </>
      )}
      {missingSigns.length > 0 && (
        <>
          <h3 className="mt-2 font-medium">{t("missingSigns")}</h3>
          <ul className="list-disc pl-5 marker:text-primary">
            {missingSigns.map((sign) => (
              <li key={sign} className="wrap-break-word">
                {sign}
              </li>
            ))}
          </ul>
        </>
      )}
      {status !== "sent" && canApprove && <p className="text-muted-foreground">{t("fromPlanHint")}</p>}
    </div>
  );

  return (
    <section aria-labelledby="owner-summary-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id="owner-summary-title" ref={heading} tabIndex={-1} className="scroll-mt-20 font-display text-xl outline-none">
          {t("title")}
        </h2>
        {summary && status && <StatusBadge tone={OWNER_SUMMARY_TONE[status]}>{tStatus(status)}</StatusBadge>}
      </div>
      <p role="status" className="sr-only">
        {wasSentNow && t("sentNow", { owner: visit.ownerName })}
      </p>

      {!summary ? (
        <>
          <p className="max-w-prose text-sm text-muted-foreground">
            {t(!canApprove ? "noneYet" : hasAiConsent ? "aboutAi" : "aboutNoAi", { owner: visit.ownerName })}
          </p>
          {canApprove && (
            <Button variant="outline" className="self-start" onClick={draft}>
              {hasAiConsent && <SparklesIcon aria-hidden strokeWidth={1.5} />}
              {t(hasAiConsent ? "generate" : "write")}
            </Button>
          )}
          {blocker.shown && <FieldError>{blocker.shown}</FieldError>}
        </>
      ) : status !== "sent" && canApprove ? (
        <>
          <p className="max-w-prose text-sm text-muted-foreground">
            {t(hasAiConsent ? "draftAi" : "draftNoAi", { owner: visit.ownerName })}
          </p>
          <OwnerSummaryForm
            summary={summary}
            ownerName={visit.ownerName}
            blocker={planBlocker}
            isPrimary={visit.status === "completed"}
            onSave={onDraft}
            onSend={(next) => {
              onSend(next);
              setWasSentNow(true);
            }}
          >
            {fromPlan}
          </OwnerSummaryForm>
        </>
      ) : (
        <>
          {status !== "sent" && <p className="text-sm text-muted-foreground">{t("waitsForVet")}</p>}
          <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-6">
            <h3 className="font-display text-xl text-balance">{summary.headline}</h3>
            <p className="max-w-prose wrap-break-word whitespace-pre-line">{summary.whatWeFound}</p>
            {fromPlan}
            {LISTS.filter((key) => summary[key].length > 0).map((key) => (
              <div key={key} className="flex flex-col gap-1 text-sm">
                <h3 className="font-medium">{t(key)}</h3>
                <ul className="list-disc pl-5 marker:text-primary">
                  {summary[key].map((item) => (
                    <li key={item} className="wrap-break-word">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {status === "sent" && note?.sentAt && <ApprovalStamp by={approvedBy} at={note.sentAt} timeZone={timeZone} />}
          </div>
        </>
      )}
    </section>
  );
}
