import Link from "next/link";
import { cn } from "cn";
import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { PetPicture } from "@/components/shared/pet-picture";
import { Status } from "@/components/shared/status";
import { textLink } from "@/components/shared/text-link";
import { ClinicTime, DateBlock, When } from "@/components/shared/time";
import type { ReminderRow, VisitRow } from "@/lib/owner/queries";
import { daysUntil } from "@repo/core/owner/logic";
import { ReminderAction, SnoozeButton } from "./reminders";

const row = "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 py-4 @xl:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-x-6";

/** One reminder: when, what, for whom, and the next step. Only an overdue one gets a real button. */
export function ReminderItem({ reminder: r, now, tz, snooze = false }: { reminder: ReminderRow; now: number; tz: string; snooze?: boolean }) {
  const t = useTranslations("owner.reminders");
  const done = r.status === "done";
  const days = daysUntil(r.due_at, now, tz);
  const overdue = !done && days < 0;
  const snoozed = r.snoozed_until && Date.parse(r.snoozed_until) > now ? r.snoozed_until : null;
  return (
    <li className={row}>
      <DateBlock at={r.due_at} tz={tz} now={now} />
      <div className="flex min-w-0 items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-6 font-semibold">{r.title}</p>
          <p className="@3xl:hidden">{r.pet_name}</p>
          {done ? <Status value="done" /> : overdue ? (
            <p className="flex items-center gap-1 font-semibold text-destructive"><CircleAlert aria-hidden className="size-4" strokeWidth={1.5} />{t("overdue_by", { days: -days })}</p>
          ) : <p className="text-muted-foreground">{t("in_days", { days })}</p>}
          {snoozed && <p className="text-sm text-muted-foreground">{t.rich("snoozed_until", { date: () => <When key="d" at={snoozed} tz={tz} /> })}</p>}
        </div>
        <span className="flex shrink-0 items-center gap-3 @3xl:w-32"><PetPicture pet={r.pet} /><span className="truncate @max-3xl:hidden">{r.pet_name}</span></span>
      </div>
      {!done && (
        // The same width on every row, so the pets line up.
        <div className={cn("flex flex-wrap items-center gap-x-6 @max-xl:col-start-2 @max-xl:*:justify-start @xl:justify-end @xl:*:justify-end", snooze ? "@xl:min-w-64" : "@xl:min-w-28")}>
          {snooze && !snoozed && <SnoozeButton id={r.id} title={r.title} />}
          <ReminderAction reminder={r} strong={overdue} />
        </div>
      )}
    </li>
  );
}

/** One visit in a list. */
export function VisitItem({ visit: v, now, tz }: { visit: VisitRow; now: number; tz: string }) {
  const t = useTranslations("owner.visits");
  return (
    <li className={row}>
      <DateBlock at={v.starts_at} tz={tz} now={now} />
      <div className="flex min-w-0 items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-6 font-semibold">{t("row", { service: v.service_name, pet: v.pet_name })}</p>
          <p className="text-muted-foreground"><When at={v.starts_at} tz={tz} as="zoned" />, {v.vet_name}<ClinicTime at={v.starts_at} tz={tz} clinicTz={v.clinic.timezone} /></p>
          <Status value={v.status} />
        </div>
        <PetPicture pet={v.pet} />
      </div>
      <Link href={`/app/visits/${v.id}`} className={`${textLink} @max-xl:col-start-2 justify-self-start`}>{t("see")}<span className="sr-only"> {t("row", { service: v.service_name, pet: v.pet_name })}</span></Link>
    </li>
  );
}
