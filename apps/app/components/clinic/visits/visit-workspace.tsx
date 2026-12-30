"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Tabs } from "radix-ui";
import { useState } from "react";
import { INTAKE_TONE, StatusBadge, VISIT_TONE } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Clinic, Patient, Rule, VcprEvent, Visit } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import type { VcprValidity } from "@/lib/clinic/vcpr";
import { currentPath, decisionInForce, planProblems, prescribingLimits } from "@/lib/clinic/visit-path";
import type { Option } from "../filter";
import { IntakeSummary } from "../intake/intake-summary";
import { useVisit } from "../schedule-context";
import { ScreenHeader } from "../screen-header";
import { useExams, useVisitFile, type VisitFile } from "../visit-files";
import { OwnerTime, useStartTime } from "../visit-time";
import { OwnerSummary } from "./owner-summary";
import { PlanForm } from "./plan-form";
import { PlanView } from "./plan-view";
import { RulesCard } from "./rules-card";
import { type Safety, SafetyFacts } from "./safety-facts";
import { VcprCard } from "./vcpr-card";
import { VisitActions } from "./visit-actions";
import { useVisitNote, VisitNotes } from "./visit-notes";

const TABS = ["visit", "patient", "rules"] as const;
const PANEL = "min-w-0 flex-col gap-8 outline-none data-[state=active]:flex data-[state=inactive]:hidden xl:data-[state=inactive]:flex";

/** Everything about one visit: the pet on the left, the vet's work in the middle, the rules on the right. */
export function VisitWorkspace({
  visit: savedVisit,
  file: savedFile,
  exams: savedExams,
  validity,
  rules,
  region,
  serviceName,
  hasAiConsent,
  staff,
  viewerId,
  clinic: { now, timezone },
  canWrite: mayWrite,
  canRun,
  canApprove,
  canEstimate,
  canRefer,
  safety,
  patient,
  records,
  payment,
}: {
  visit: Visit;
  file: VisitFile;
  exams: VcprEvent[];
  validity: VcprValidity | null;
  /** The rules behind the decision. */
  rules: Rule[];
  region: Patient["region"];
  serviceName: string;
  hasAiConsent: boolean;
  staff: Option[];
  viewerId: string;
  clinic: Pick<Clinic, "now" | "timezone">;
  canWrite: boolean;
  canRun: boolean;
  canApprove: boolean;
  canEstimate: boolean;
  canRefer: boolean;
  safety: Safety;
  patient: React.ReactNode;
  records: React.ReactNode;
  /** Only for roles that manage payments. */
  payment?: React.ReactNode;
}) {
  const t = useTranslations();
  const startTime = useStartTime();
  const [visit, saveVisit] = useVisit(savedVisit);
  const [{ intake, plan, decision: savedDecision }, changeFile] = useVisitFile(visit.id, savedFile);
  const [note, saveNote] = useVisitNote(visit.id, savedFile.note, viewerId);
  const [exams, addExam] = useExams(visit.patientId, savedExams);
  const [hasUnsavedPlan, setHasUnsavedPlan] = useState(false);

  const today = dateInZone(now, timezone);
  const visitDate = dateInZone(visit.startsAt, timezone);
  const staffName = (id: string | null | undefined) => staff.find((member) => member.id === id)?.name ?? "";
  // The owner has the plan once the summary is sent, and a visit that did not happen has none.
  const isOpen =
    visit.ownerSummaryStatus !== "sent" && ["booked", "checked_in", "in_progress", "completed"].includes(visit.status);
  const canWrite = mayWrite && isOpen;
  // The rules look at the license of the vet who does the work, who is not always the one that was booked.
  const actingVetId = canRun && isOpen ? viewerId : visit.vetId;
  const decision = decisionInForce({ ...visit, vetId: actingVetId }, savedVisit, savedDecision, timezone);
  const limits = prescribingLimits(decision);
  const hasExam = exams.some(({ visitId, kind }) => visitId === visit.id && kind === "in_person_exam");

  function planBlocker() {
    if (hasUnsavedPlan) return t("visit.plan.unsaved");
    return planProblems(plan?.medicines ?? [], limits).length > 0 ? t("visit.plan.pastLimits") : null;
  }

  // The exam was on the day of the visit, also when it is written down later.
  function addExamOfVisit(kind: VcprEvent["kind"]) {
    addExam({ id: crypto.randomUUID(), patientId: visit.patientId, vetId: viewerId, kind, occurredOn: visitDate, visitId: visit.id });
  }

  // Advice alone is not an exam, so it does not renew the relationship.
  const isVideoExam = decision !== null && ["prescribe_limited", "telemedicine"].includes(currentPath(decision));

  function complete() {
    saveVisit({ ...visit, status: "completed" });
    if (isVideoExam) addExamOfVisit("video_exam");
  }

  const isIntakeApproved = visit.intakeStatus === "approved";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="flex min-w-0 flex-col gap-2">
          <ScreenHeader
            title={t("visit.title", { pet: visit.pet.name })}
            about={t("visit.about", {
              time: startTime(visit, timezone, true),
              service: serviceName,
              vet: staffName(visit.vetId),
            })}
            back={{ href: "/clinic", label: t("console.screens.today") }}
          />
          <OwnerTime visit={visit} timeZone={timezone} className="text-sm" />
          <p className="max-w-prose wrap-break-word">{visit.reason}</p>
          <StatusBadge tone={VISIT_TONE[visit.status]}>{t(`status.visit.${visit.status}`)}</StatusBadge>
        </div>
        {canRun && (
          <VisitActions
            visit={visit}
            isToday={visitDate === today}
            planBlocker={planBlocker()}
            examNote={isVideoExam ? "videoExam" : visit.mode === "in_person" && !hasExam ? "noExam" : null}
            onStart={() => saveVisit({ ...visit, status: "in_progress" })}
            onComplete={complete}
          />
        )}
      </div>

      <Tabs.Root defaultValue="visit" className="flex flex-col gap-6">
        <Tabs.List aria-label={t("visit.tabs.label")} className="flex border-b border-input xl:hidden">
          {[...TABS, ...(payment ? (["payment"] as const) : [])].map((tab) => (
            <Tabs.Trigger
              key={tab}
              value={tab}
              className="-mb-px min-h-11 border-b-2 border-transparent px-4 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:text-primary data-[state=active]:border-primary data-[state=active]:text-foreground"
            >
              {t(`visit.tabs.${tab}`)}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        {/* All stay mounted, so nothing that is typed is lost, and wide screens show them side by side. */}
        <div className="grid items-start gap-x-6 xl:grid-cols-[16rem_minmax(0,1fr)_17rem] 2xl:grid-cols-[19rem_minmax(0,1fr)_20rem] 2xl:gap-x-10">
          <Tabs.Content forceMount value="patient" tabIndex={-1} className={PANEL}>
            {patient}
            <section aria-labelledby="intake-title" className="flex flex-col gap-2">
              <h2 id="intake-title" className="font-display text-xl">
                {t("console.screens.intake")}
              </h2>
              <StatusBadge tone={INTAKE_TONE[visit.intakeStatus]}>{t(`status.intake.${visit.intakeStatus}`)}</StatusBadge>
              {isIntakeApproved && intake?.summary ? (
                <IntakeSummary summary={intake.summary} />
              ) : (
                <p className="text-sm">{t("visit.intakeNotApproved")}</p>
              )}
              <Link
                href={`/clinic/intake/${visit.id}`}
                className="-mx-2 inline-flex min-h-11 w-fit items-center rounded-sm px-2 text-sm font-medium text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
              >
                {t("visit.openIntake")}
              </Link>
            </section>
            {records}
          </Tabs.Content>

          <Tabs.Content forceMount value="visit" tabIndex={-1} className={PANEL}>
            <VisitNotes
              note={note}
              author={staffName(note?.authorId)}
              onChange={canWrite ? (body) => saveNote({ body }) : undefined}
            />

            <section aria-labelledby="plan-title" className="flex flex-col gap-3">
              <h2 id="plan-title" className="font-display text-xl">
                {t("visit.plan.title")}
              </h2>
              <SafetyFacts safety={safety} intakeAllergies={intake?.summary?.allergies ?? []} isIntakeApproved={isIntakeApproved} />
              {canWrite ? (
                <PlanForm
                  plan={plan}
                  limits={limits}
                  visitDate={visitDate}
                  onChanges={setHasUnsavedPlan}
                  onSave={(next) => changeFile({ plan: { visitId: visit.id, ...next } })}
                />
              ) : (
                <PlanView plan={plan} />
              )}
            </section>

            {(["in_progress", "completed"].includes(visit.status) || note?.ownerSummary) && (
              <OwnerSummary
                visit={visit}
                note={note}
                plan={plan}
                hasAiConsent={hasAiConsent}
                canApprove={canApprove}
                planBlocker={planBlocker()}
                approvedBy={staffName(note?.approvedById)}
                timeZone={timezone}
                onDraft={(ownerSummary) => {
                  saveNote({ ownerSummary });
                  saveVisit({ ...visit, ownerSummaryStatus: "draft" });
                }}
                onSend={(ownerSummary) => {
                  saveNote({ ownerSummary, approvedById: viewerId, sentAt: now });
                  saveVisit({ ...visit, ownerSummaryStatus: "sent" });
                }}
              />
            )}
          </Tabs.Content>

          <div className="min-w-0 xl:flex xl:flex-col xl:gap-8">
            <Tabs.Content forceMount value="rules" tabIndex={-1} className={PANEL}>
              <RulesCard
                decision={decision}
                rules={rules.filter(({ id }) => decision?.ruleIds.includes(id))}
                region={region}
                vetName={staffName(actingVetId)}
                staff={staff}
                canChoose={canRun && isOpen && visit.status !== "completed"}
                onChoose={(path, reason) => {
                  if (!decision) return;
                  const choice = { path, reason, chosenById: viewerId, chosenAt: now };
                  changeFile({ decision: { ...decision, stricter: [...decision.stricter, choice] } });
                }}
              />
              <VcprCard
                events={exams}
                validity={validity}
                region={region}
                today={today}
                petName={visit.pet.name}
                visitDate={visitDate}
                onRecordExam={
                  canRun && visit.mode === "in_person" && ["in_progress", "completed"].includes(visit.status) && !hasExam
                    ? () => addExamOfVisit("in_person_exam")
                    : undefined
                }
              />
              {(canEstimate || canRefer) && (
                <section aria-labelledby="next-steps-title" className="flex flex-col items-start gap-3">
                  <h2 id="next-steps-title" className="font-display text-xl">
                    {t("visit.nextSteps.title")}
                  </h2>
                  {canEstimate && (
                    <Button variant="outline" asChild>
                      <Link href={`/clinic/estimates/new?visit=${visit.id}`}>{t("visit.nextSteps.estimate")}</Link>
                    </Button>
                  )}
                  {canRefer && (
                    <Button variant="outline" asChild>
                      <Link href={`/clinic/referrals/new?visit=${visit.id}`}>{t("visit.nextSteps.referral")}</Link>
                    </Button>
                  )}
                </section>
              )}
            </Tabs.Content>
            {payment && (
              <Tabs.Content forceMount value="payment" tabIndex={-1} className={PANEL}>
                {payment}
              </Tabs.Content>
            )}
          </div>
        </div>
      </Tabs.Root>
    </div>
  );
}
