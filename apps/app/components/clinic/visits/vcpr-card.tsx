"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { StatusBadge, VCPR_TONE } from "@/components/shared/status-badge";
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { VcprEvent } from "@/lib/clinic/data";
import type { RegionCode } from "@/lib/clinic/regions";
import { type VcprValidity, vcprStatus } from "@/lib/clinic/vcpr";

/** Whether the vet-client-patient relationship is in force, which most rules depend on. */
export function VcprCard({
  events,
  validity,
  region,
  today,
  petName,
  onRecordExam,
}: {
  events: VcprEvent[];
  /** Null when no checked rule says how long it lasts. */
  validity: VcprValidity | null;
  region: RegionCode;
  today: string;
  petName: string;
  /** Left out when there is no exam to record. */
  onRecordExam?: () => void;
}) {
  const t = useTranslations("visit.vcpr");
  const tStatus = useTranslations("status.vcpr");
  const tRegions = useTranslations("regions");
  const format = useFormatter();
  const heading = useRef<HTMLHeadingElement>(null);
  const recordButton = useRef<HTMLButtonElement>(null);
  const [wasRecorded, setWasRecorded] = useState(false);
  const day = (date: string) => format.dateTime(new Date(date), { dateStyle: "medium", timeZone: "UTC" });
  const { status, validUntil } = vcprStatus(events, validity, today);
  const last = (kind: VcprEvent["kind"]) =>
    events
      .filter((event) => event.kind === kind)
      .map(({ occurredOn }) => occurredOn)
      .sort()
      .at(-1);

  const facts = [
    { key: "inPerson", date: last("in_person_exam") },
    { key: "video", date: last("video_exam") },
    ...(validUntil ? [{ key: "validUntil" as const, date: validUntil }] : []),
  ] as const;

  return (
    <section
      aria-labelledby="vcpr-title"
      className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 text-sm text-card-foreground"
    >
      <h2 id="vcpr-title" ref={heading} tabIndex={-1} className="scroll-mt-20 font-display text-xl outline-none">
        {t("title")}
      </h2>
      <StatusBadge tone={VCPR_TONE[status]}>{tStatus(status)}</StatusBadge>
      <dl className="divide-y divide-border border-y border-border tabular-nums">
        {facts.map(({ key, date }) => (
          <div key={key} className="flex justify-between gap-4 py-2">
            <dt className="text-muted-foreground">{t(key)}</dt>
            <dd className="text-right">{date ? day(date) : t("never")}</dd>
          </div>
        ))}
      </dl>
      {!validity && events.length > 0 && <p>{t("noRule", { region: tRegions(region) })}</p>}
      <p role="status" className="sr-only">
        {wasRecorded && t("recorded")}
      </p>
      {/* The dialog stays when its button goes, so it can hand the focus to the heading. */}
      <AlertDialog>
        {onRecordExam && (
          <AlertDialogTrigger asChild>
            <Button ref={recordButton} variant="outline" className="self-start">
              {t("record")}
            </Button>
          </AlertDialogTrigger>
        )}
        <AlertDialogContent
          title={t("confirm.title", { pet: petName })}
          body={t("confirm.body")}
          cancelLabel={t("confirm.cancel")}
          confirm={
            <Button
              onClick={() => {
                onRecordExam?.();
                setWasRecorded(true);
              }}
            >
              {t("confirm.record")}
            </Button>
          }
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            // The button is gone once the exam is recorded.
            (recordButton.current ?? heading.current)?.focus();
          }}
        />
      </AlertDialog>
    </section>
  );
}
