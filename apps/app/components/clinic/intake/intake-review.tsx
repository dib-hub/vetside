"use client";

import { ClockIcon } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { StateMessage } from "@/components/shared/state-message";
import { INTAKE_TONE, StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Clinic, Intake, IntakeSummary as Summary, RecordItem, Visit } from "@/lib/clinic/data";
import { ApprovalStamp } from "../approval-stamp";
import type { Option } from "../filter";
import { RecordLedger } from "../record-ledger";
import { useVisit } from "../schedule-context";
import { ScreenHeader } from "../screen-header";
import { SidePanel } from "../side-panel";
import { useVisitFile } from "../visit-files";
import { OwnerTime, useStartTime } from "../visit-time";
import { AskOwnerForm } from "./ask-owner-form";
import { IntakeForm } from "./intake-form";
import { IntakeSummary } from "./intake-summary";

const ANSWERS = ["problem", "since", "eating", "energy", "stomach"] as const;

/** One intake: what the owner said, the summary for the vet, and the three things staff can do with it. */
export function IntakeReview({
  visit: savedVisit,
  intake: savedIntake,
  timeline,
  medicines,
  allergies,
  hasAiConsent,
  canApprove,
  viewerId,
  staff,
  clinic: { now, timezone },
}: {
  visit: Visit;
  intake: Intake | null;
  /** Confirmed entries only. */
  timeline: RecordItem[];
  medicines: RecordItem[];
  allergies: RecordItem[];
  hasAiConsent: boolean;
  canApprove: boolean;
  viewerId: string;
  staff: Option[];
  clinic: Pick<Clinic, "now" | "timezone">;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const startTime = useStartTime();
  const [visit, saveVisit] = useVisit(savedVisit);
  const [{ intake }, changeFile] = useVisitFile(visit.id, { intake: savedIntake });
  const [isEditing, setIsEditing] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [done, setDone] = useState<"approved" | "saved" | "asked" | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // The buttons that were used are gone or have moved, so the focus goes to the summary they changed.
  useEffect(() => {
    if (done === "approved" || done === "saved") heading.current?.focus();
  }, [done]);

  const staffName = (id: string | null) => staff.find((member) => member.id === id)?.name ?? "";
  const summary = intake?.summary ?? null;
  const isApproved = visit.intakeStatus === "approved";
  const canChange = canApprove && ["booked", "checked_in", "in_progress"].includes(visit.status);

  function change(changes: Partial<Intake>, intakeStatus: Visit["intakeStatus"], next: typeof done) {
    if (!intake) return;
    changeFile({ intake: { ...intake, ...changes } });
    saveVisit({ ...visit, intakeStatus });
    setDone(next);
  }

  function closeForm() {
    setIsEditing(false);
    setTimeout(() => heading.current?.focus());
  }

  function save(draft: Omit<Summary, "writtenBy" | "isEdited">, hasChanges: boolean) {
    // Nothing changed, so an approval still holds.
    if (summary && !hasChanges) return closeForm();
    const writtenBy = summary?.writtenBy ?? "staff";
    const isEdited = writtenBy === "ai" && (hasChanges || Boolean(summary?.isEdited));
    // A changed summary needs a new approval, and one that waits for the owner still does.
    const next = visit.intakeStatus === "needs_info" ? "needs_info" : "summary_ready";
    change({ summary: { ...draft, writtenBy, isEdited }, approvedById: null, approvedAt: null }, next, "saved");
    setIsEditing(false);
  }

  /** A new summary starts from the owner's own words and what the record already says. */
  const blank = (answers: Intake["answers"]) => ({
    presentingProblem: answers.problem,
    duration: answers.since,
    keyHistory: [],
    currentMeds: medicines.map(({ name }) => name),
    allergies: allergies.map(({ name }) => name),
    relevantItemIds: [],
    missingInfo: [],
    questionsForVet: [],
  });

  function provenance() {
    if (!summary) return t(hasAiConsent ? "intake.aiPending" : "intake.noAiConsent");
    if (summary.writtenBy === "staff") return t("intake.byStaff");
    if (summary.isEdited) return t("intake.byAiEdited");
    return t(canChange && !isApproved ? "intake.byAiToCheck" : "intake.byAi");
  }

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <div className="flex flex-col gap-2">
        <ScreenHeader
          title={t("intake.title", { pet: visit.pet.name })}
          about={t("intake.about", {
            time: startTime(visit, timezone, true),
            mode: t(`visitMode.${visit.mode}`),
            vet: staffName(visit.vetId),
          })}
          back={{ href: "/clinic/intake", label: t("console.screens.intake") }}
        />
        <OwnerTime visit={visit} timeZone={timezone} className="text-sm" />
        <StatusBadge tone={INTAKE_TONE[visit.intakeStatus]}>{t(`status.intake.${visit.intakeStatus}`)}</StatusBadge>
        <div className="flex flex-wrap gap-x-4 text-sm">
          {(["visits", "patients"] as const).map((screen) => (
            <Link
              key={screen}
              href={`/clinic/${screen}/${screen === "visits" ? visit.id : visit.patientId}`}
              className="-mx-2 inline-flex min-h-11 items-center rounded-sm px-2 font-medium text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
            >
              {t(screen === "visits" ? "calendar.visit.openVisit" : "calendar.visit.openPatient")}
            </Link>
          ))}
        </div>
      </div>

      {!intake ? (
        <StateMessage icon={ClockIcon} heading="h2" title={t("intake.notStarted.title")} body={t("intake.notStarted.body")} />
      ) : (
        <div className="grid items-start gap-x-12 gap-y-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <section aria-labelledby="summary-title" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="summary-title" ref={heading} tabIndex={-1} className="scroll-mt-20 font-display text-xl outline-none">
                {t("intake.summaryTitle")}
              </h2>
              {!isEditing && <p className="max-w-prose text-sm text-muted-foreground">{provenance()}</p>}
            </div>
            <p role="status" className="text-sm empty:sr-only">
              {done && !isEditing && t(`intake.done.${done}`, { pet: visit.pet.name })}
            </p>

            {isEditing ? (
              <IntakeForm
                start={summary ?? blank(intake.answers)}
                records={timeline}
                onSave={save}
                onCancel={closeForm}
              />
            ) : (
              <>
                {summary && <IntakeSummary summary={summary} />}
                {summary && summary.relevantItemIds.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold">{t("intake.summary.relevantItemIds")}</h3>
                    <RecordLedger items={timeline.filter(({ id }) => summary.relevantItemIds.includes(id))} />
                  </div>
                )}
                {isApproved && intake.approvedAt && (
                  <ApprovalStamp by={staffName(intake.approvedById)} at={intake.approvedAt} timeZone={timezone} />
                )}
                {canChange && (
                  <div className="flex flex-wrap gap-3 border-t border-border pt-6">
                    {summary && !isApproved && (
                      <Button onClick={() => change({ approvedById: viewerId, approvedAt: now }, "approved", "approved")}>
                        {t("intake.approve")}
                      </Button>
                    )}
                    <Button
                      variant={summary ? "outline" : "default"}
                      onClick={() => {
                        setDone(null);
                        setIsEditing(true);
                      }}
                    >
                      {t(summary ? "intake.edit" : "intake.write")}
                    </Button>
                    {!isApproved && (
                      <Button
                        id="ask-owner"
                        variant="outline"
                        onClick={() => {
                          setDone(null);
                          setIsAsking(true);
                        }}
                      >
                        {t("intake.ask.open")}
                      </Button>
                    )}
                  </div>
                )}
              </>
            )}
          </section>

          <aside aria-label={t("intake.answersTitle")} className="flex min-w-0 flex-col gap-8 text-sm">
            <section aria-labelledby="answers-title">
              <h2 id="answers-title" className="mb-2 font-display text-xl">
                {t("intake.answersTitle")}
              </h2>
              <dl className="divide-y divide-border border-y border-border">
                {ANSWERS.map((key) => (
                  <div key={key} className="py-2">
                    <dt className="text-muted-foreground">{t(`intake.answers.${key}`)}</dt>
                    <dd className="wrap-break-word">{intake.answers[key]}</dd>
                  </div>
                ))}
              </dl>
            </section>
            {intake.requests.length > 0 && (
              <section aria-labelledby="request-title">
                <h2 id="request-title" className="mb-2 font-display text-xl">
                  {t("intake.requestTitle")}
                </h2>
                <ul className="flex flex-col gap-4">
                  {intake.requests.map(({ question, askedAt, askedById }, index) => (
                    <li key={index}>
                      <p className="wrap-break-word">{question}</p>
                      <p className="mt-1 text-muted-foreground">
                        {t("intake.requestBy", {
                          name: staffName(askedById),
                          time: format.dateTime(new Date(askedAt), {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                            timeZone: timezone,
                          }),
                        })}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      )}

      <SidePanel
        title={t("intake.ask.title", { owner: visit.ownerName })}
        about={t("intake.ask.about")}
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
        focusAfter="ask-owner"
      >
        <AskOwnerForm
          onSend={(question) => {
            const requests = [...(intake?.requests ?? []), { question, askedAt: now, askedById: viewerId }];
            change({ requests }, "needs_info", "asked");
            setIsAsking(false);
          }}
        />
      </SidePanel>
    </div>
  );
}
