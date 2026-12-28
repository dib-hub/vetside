import { BuildingIcon, VideoIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { INTAKE_TONE, OWNER_SUMMARY_TONE, StatusBadge, VISIT_TONE } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Visit } from "@/lib/clinic/data";
import { OwnerTime, useStartTime } from "./visit-time";

export const MODE_ICON = { video: VideoIcon, in_person: BuildingIcon };

export const visitLinkId = (visitId: string) => `visit-${visitId}`;

export function VisitCard({
  visit,
  vetName,
  timeZone,
  hasDay,
  onCheckIn,
  noShowButton,
}: {
  visit: Visit;
  vetName: string;
  timeZone: string;
  /** Says the day too, for a visit that was not today. */
  hasDay: boolean;
  onCheckIn?: () => void;
  noShowButton?: React.ReactNode;
}) {
  const t = useTranslations();
  const startTime = useStartTime();
  const ModeIcon = MODE_ICON[visit.mode];

  return (
    <article className="flex flex-col gap-2 rounded-md border border-border bg-card p-3 text-sm text-card-foreground">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <time dateTime={visit.startsAt} className="font-medium tabular-nums">
          {startTime(visit, timeZone, hasDay)}
        </time>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <ModeIcon aria-hidden strokeWidth={1.5} className="size-4" />
          {t(`visitMode.${visit.mode}`)}
        </span>
        <OwnerTime visit={visit} timeZone={timeZone} className="w-full text-xs" />
      </div>

      <div className="min-w-0">
        <Link
          id={visitLinkId(visit.id)}
          href={`/clinic/visits/${visit.id}`}
          className="-my-2.5 inline-flex min-h-11 max-w-full min-w-11 items-center rounded-sm text-base font-medium underline-offset-4 outline-none hover:underline active:text-primary focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="truncate">{visit.pet.name}</span>
        </Link>
        <p className="text-xs text-muted-foreground">
          {t("today.board.petDetails", { species: t(`species.${visit.pet.species}`), breed: visit.pet.breed })}
        </p>
      </div>

      <p className="break-words">{visit.reason}</p>
      <div className="text-xs text-muted-foreground">
        <p>{t("today.board.owner", { name: visit.ownerName })}</p>
        <p>{vetName}</p>
      </div>

      <VisitStatus visit={visit} />

      {onCheckIn && (
        <Button
          variant="outline"
          onClick={onCheckIn}
          aria-label={t("today.board.checkInLabel", { pet: visit.pet.name })}
        >
          {t("today.board.checkIn")}
        </Button>
      )}
      {noShowButton}
    </article>
  );
}

/** Before the visit the intake matters, after it the owner summary does. */
function VisitStatus({ visit }: { visit: Visit }) {
  const t = useTranslations("status");
  if (visit.status === "booked" || visit.status === "checked_in") {
    return <StatusBadge tone={INTAKE_TONE[visit.intakeStatus]}>{t(`intake.${visit.intakeStatus}`)}</StatusBadge>;
  }
  if (visit.status === "completed" && visit.ownerSummaryStatus) {
    return (
      <StatusBadge tone={OWNER_SUMMARY_TONE[visit.ownerSummaryStatus]}>
        {t(`ownerSummary.${visit.ownerSummaryStatus}`)}
      </StatusBadge>
    );
  }
  return <StatusBadge tone={VISIT_TONE[visit.status]}>{t(`visit.${visit.status}`)}</StatusBadge>;
}
