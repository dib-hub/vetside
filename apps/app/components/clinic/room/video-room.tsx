"use client";

import { PhoneIcon, VideoOffIcon } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useRef } from "react";
import { StateMessage } from "@/components/shared/state-message";
import { INTAKE_TONE, StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Clinic, Visit } from "@/lib/clinic/data";
import { formatPhone } from "@/lib/clinic/phone";
import { currentPath, decisionInForce, prescribingLimits } from "@/lib/clinic/visit-path";
import type { Option } from "../filter";
import { IntakeSummary } from "../intake/intake-summary";
import { ReadOnlyNote } from "../read-only";
import { useVisit } from "../schedule-context";
import { ScreenHeader } from "../screen-header";
import { useVisitFile, type VisitFile } from "../visit-files";
import { OwnerTime, useStartTime } from "../visit-time";
import { type Safety, SafetyFacts } from "../visits/safety-facts";
import { useVisitNote, VisitNotes } from "../visits/visit-notes";

/** Owners can join from this many minutes before the visit. */
const OPENS_BEFORE_MIN = 10;

/** The call, with what the vet needs to see and write beside it. */
export function VideoRoom({
  visit: savedVisit,
  file: savedFile,
  safety,
  ownerPhone,
  staff,
  viewerId,
  clinic: { now, timezone, phone },
  canRun,
}: {
  visit: Visit;
  file: Pick<VisitFile, "intake" | "note" | "decision">;
  safety: Safety;
  ownerPhone: string;
  staff: Option[];
  viewerId: string;
  clinic: Pick<Clinic, "now" | "timezone" | "phone">;
  canRun: boolean;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const startTime = useStartTime();
  const [visit, saveVisit] = useVisit(savedVisit);
  const [{ intake, decision: savedDecision }] = useVisitFile(visit.id, savedFile);
  const [note, saveNote] = useVisitNote(visit.id, savedFile.note, viewerId);
  const message = useRef<HTMLParagraphElement>(null);

  const visitHref = `/clinic/visits/${visit.id}`;
  const owner = visit.ownerName;
  const staffName = (id: string | undefined) => staff.find((member) => member.id === id)?.name ?? "";

  if (!["booked", "checked_in", "in_progress"].includes(visit.status)) {
    return (
      <StateMessage
        icon={VideoOffIcon}
        title={t("room.over.title", { pet: visit.pet.name })}
        body={t("room.over.body", { status: t(`status.visit.${visit.status}`) })}
      >
        <Button asChild>
          <Link href={visitHref}>{t("room.back")}</Link>
        </Button>
      </StateMessage>
    );
  }

  const isOpen = Date.parse(visit.startsAt) - Date.parse(now) <= OPENS_BEFORE_MIN * 60_000;
  function whereOwnerIs() {
    if (visit.status === "in_progress") return t("room.started");
    if (visit.status === "checked_in") return t("room.waiting", { owner });
    return isOpen ? t("room.notJoined", { owner }) : t("room.opensBefore", { owner, count: OPENS_BEFORE_MIN });
  }

  // The rules look at the license of the vet who takes the call, who is not always the one that was booked.
  const decision = decisionInForce({ ...visit, vetId: canRun ? viewerId : visit.vetId }, savedVisit, savedDecision, timezone);
  const limits = prescribingLimits(decision);
  const isIntakeApproved = visit.intakeStatus === "approved";
  const phones = [
    { key: "owner", number: ownerPhone, label: t("room.call", { owner }) },
    { key: "clinic", number: phone, label: t("room.callClinic") },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <ScreenHeader
          title={t("room.title", { pet: visit.pet.name })}
          about={t("room.about", { time: startTime(visit, timezone, true), vet: staffName(visit.vetId) })}
        />
        <OwnerTime visit={visit} timeZone={timezone} className="text-sm" />
        <p className="max-w-prose wrap-break-word">{visit.reason}</p>
      </div>

      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <section aria-label={t("room.stage")} className="flex min-w-0 flex-col gap-4 md:sticky md:top-6">
          {/* shortcut: a plain box, put the Daily call here when the server can make rooms and tokens.
              Clicks inside that call do not reach the page, so a running call must also hold off the idle lock. */}
          <div className="flex aspect-4/3 flex-col items-center justify-center gap-3 rounded-lg bg-inverse p-6 text-center text-inverse-foreground sm:aspect-video">
            <VideoOffIcon aria-hidden strokeWidth={1.5} className="size-8" />
            <p className="max-w-xs text-sm">{t("room.noVideo")}</p>
          </div>
          <p ref={message} tabIndex={-1} role="status" className="outline-none">
            {whereOwnerIs()}
          </p>
          {!canRun && <ReadOnlyNote />}
          {canRun && visit.status === "checked_in" && (
            <Button
              // The name of the owner can be longer than a phone is wide.
              className="h-auto min-h-11 max-w-full shrink self-start py-2 text-left whitespace-normal"
              onClick={() => {
                saveVisit({ ...visit, status: "in_progress" });
                // The button is gone after this.
                message.current?.focus();
              }}
            >
              {t("room.letIn", { owner })}
            </Button>
          )}
          {visit.status === "in_progress" && (
            <Button asChild className="self-start">
              <Link href={visitHref}>{t("room.leave")}</Link>
            </Button>
          )}
          <div className="text-sm">
            <h2 className="font-medium">{t("room.trouble")}</h2>
            <ul className="flex flex-wrap gap-x-6">
              {phones.map(({ key, number, label }) => (
                <li key={key}>
                  <a
                    href={`tel:${number}`}
                    className="-mx-2 inline-flex min-h-11 items-center gap-2 rounded-sm px-2 text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
                  >
                    <PhoneIcon aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
                    <span>
                      {label} <span className="whitespace-nowrap tabular-nums">{formatPhone(number)}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div className="flex min-w-0 flex-col gap-8">
          <SafetyFacts safety={safety} intakeAllergies={intake?.summary?.allergies ?? []} isIntakeApproved={isIntakeApproved} />
          {decision && (
            <section aria-labelledby="rules-title" className="text-sm">
              <h2 id="rules-title" className="mb-1 font-display text-xl">
                {t("visit.rules.title")}
              </h2>
              <p>
                {limits?.isAllowed
                  ? t("room.limits", {
                      path: t(`visit.rules.paths.${currentPath(decision)}.title`),
                      days: limits.maxSupplyDays,
                      refills: limits.maxRefills,
                    })
                  : t(`visit.rules.paths.${currentPath(decision)}.title`)}
              </p>
              {limits?.isAllowed && limits.blockedDrugClasses.length > 0 && (
                <p>
                  {t("room.blocked", {
                    classes: format.list(limits.blockedDrugClasses.map((drugClass) => t(`rules.drugClasses.${drugClass}`))),
                  })}
                </p>
              )}
            </section>
          )}
          <VisitNotes
            note={note}
            author={staffName(note?.authorId)}
            onChange={canRun && visit.ownerSummaryStatus !== "sent" ? (body) => saveNote({ body }) : undefined}
          />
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
          </section>
        </div>
      </div>
    </div>
  );
}
