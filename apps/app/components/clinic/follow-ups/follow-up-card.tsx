import { useFormatter, useTranslations } from "next-intl";
import { FOLLOW_UP_TONE, StatusBadge } from "@/components/shared/status-badge";
import type { Estimate, FollowUp, Visit } from "@/lib/clinic/data";
import { dateInZone, daysBetween } from "@/lib/clinic/dates";
import { estimateTotal } from "@/lib/clinic/estimates";
import { isOpen } from "@/lib/clinic/follow-ups";
import { takesTime } from "@/lib/clinic/schedule";
import { useMoney } from "../estimates/use-money";
import { useStartTime } from "../visit-time";

/** A follow-up with the estimate it is about and the visit it is linked to. */
export type FollowUpItem = { followUp: FollowUp; estimate: Estimate; visit: Visit | null };

const followUpId = (id: string) => `follow-up-${id}`;

export function FollowUpCard({
  item: { followUp, estimate, visit },
  assigneeName,
  today,
  timeZone,
  hasDied,
  onOpen,
}: {
  item: FollowUpItem;
  assigneeName: string | null;
  today: string;
  timeZone: string;
  hasDied: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("followUps.card");
  const tReasons = useTranslations("estimates.reasons");
  const tPatients = useTranslations("patients");
  const money = useMoney();
  const { answeredAt, declinedReason, currency } = estimate;

  return (
    <article className="relative flex flex-col gap-2 rounded-md border border-border bg-card p-3 text-sm text-card-foreground hover:border-ring">
      <div className="flex items-center justify-between gap-3">
        {/* The button covers the whole card, so a click anywhere opens it. */}
        <button
          type="button"
          id={followUpId(followUp.id)}
          onClick={onOpen}
          className="-my-2.5 flex min-h-11 min-w-0 scroll-mt-16 items-center rounded-sm text-left text-base font-medium underline-offset-4 outline-none after:absolute after:inset-0 after:rounded-md hover:underline focus-visible:after:ring-2 focus-visible:after:ring-ring active:text-primary"
        >
          <span className="truncate">{estimate.petName}</span>
        </button>
        <span className="font-medium tabular-nums">{money(estimateTotal(estimate.lines), currency)}</span>
      </div>
      <div className="text-xs text-muted-foreground">
        <p>{estimate.ownerName}</p>
        {answeredAt && <p>{t("declined", { days: daysBetween(dateInZone(answeredAt, timeZone), today) })}</p>}
        {declinedReason && <p>{t("reason", { reason: tReasons(declinedReason) })}</p>}
      </div>
      {hasDied && <StatusBadge tone="neutral">{tPatients("deceased")}</StatusBadge>}
      <NextStep followUp={followUp} visit={visit} today={today} timeZone={timeZone} />
      {isOpen(followUp) && (
        <p className="text-xs text-muted-foreground">
          {assigneeName ? t("assignee", { name: assigneeName }) : t("unassigned")}
        </p>
      )}
    </article>
  );
}

/** What should happen and when, or how it ended. */
export function NextStep({
  followUp: { stage, nextActionOn, closedOn },
  visit,
  today,
  timeZone,
}: {
  followUp: FollowUp;
  visit: Visit | null;
  today: string;
  timeZone: string;
}) {
  const t = useTranslations("followUps.card");
  const tStatus = useTranslations("status.followUp");
  const format = useFormatter();
  const startTime = useStartTime();
  const day = (date: string) => format.dateTime(new Date(date), { month: "short", day: "numeric", timeZone: "UTC" });

  if (closedOn) {
    return (
      <p className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={FOLLOW_UP_TONE[stage]}>{tStatus(stage)}</StatusBadge>
        <span className="tabular-nums">{day(closedOn)}</span>
      </p>
    );
  }
  if (stage === "booked" && visit) {
    return takesTime(visit) ? (
      <p className="tabular-nums">{t("visit", { time: startTime(visit, timeZone, true) })}</p>
    ) : (
      <StatusBadge tone="danger">{t("visitOff")}</StatusBadge>
    );
  }
  if (!nextActionOn) return null;
  const daysLate = daysBetween(nextActionOn, today);
  return (
    <p className="flex flex-wrap items-center gap-2">
      <span className="tabular-nums">{t("next", { date: day(nextActionOn) })}</span>
      {daysLate === 0 && <StatusBadge tone="attention">{t("dueToday")}</StatusBadge>}
      {daysLate > 0 && <StatusBadge tone="danger">{t("late", { days: daysLate })}</StatusBadge>}
    </p>
  );
}
