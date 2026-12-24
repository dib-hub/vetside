import { BanIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { StatusBadge, VISIT_TONE } from "@/components/shared/status-badge";
import type { TimeOff, Visit } from "@/lib/clinic/data";
import { DAY_MIN } from "@/lib/clinic/schedule";
import { MODE_ICON } from "../visit-card";
import type { Column } from "./columns";

/** The calendar on a phone: the same days or vets, one below the other. */
export function CalendarList({
  columns,
  onOpenVisit,
  onOpenBlock,
}: {
  columns: Column[];
  onOpenVisit: (visit: Visit) => void;
  onOpenBlock: (block: TimeOff) => void;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const clock = (minutes: number) =>
    format.dateTime(new Date(minutes * 60_000), { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

  return (
    <div className="flex flex-col gap-8 md:hidden">
      {columns.map(({ key, title, note, hours, entries }) => (
        <section key={key} aria-labelledby={`list-title-${key}`}>
          <h3 id={`list-title-${key}`} className="border-b border-input pb-2 font-semibold">
            {title} {note && <span className="text-sm font-normal text-muted-foreground">{note}</span>}
          </h3>
          {entries.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">
              {t(hours.length > 0 ? "calendar.noVisits" : "calendar.notWorking")}
            </p>
          ) : (
            <ul className="divide-y divide-border border-b border-border">
              {entries.map(({ visit, block, span }) => {
                const ModeIcon = visit && MODE_ICON[visit.mode];
                return (
                  <li key={visit?.id ?? block?.id}>
                    <button
                      type="button"
                      id={visit ? `list-${visit.id}` : `list-${block?.id}-${key}`}
                      onClick={() => (visit ? onOpenVisit(visit) : onOpenBlock(block))}
                      className="grid w-full grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 rounded-sm py-3 text-left text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground"
                    >
                      <span className="font-medium tabular-nums">
                        {span.from === 0 && span.to === DAY_MIN ? (
                          t("calendar.allDay")
                        ) : (
                          <>
                            {clock(span.from)}
                            <span className="block text-xs font-normal text-muted-foreground">
                              {t("calendar.until", { time: clock(span.to) })}
                            </span>
                          </>
                        )}
                      </span>
                      <span className="flex min-w-0 flex-col items-start gap-1">
                        <span className="inline-flex items-center gap-1 text-base font-medium wrap-break-word">
                          {block && <BanIcon aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />}
                          {visit ? visit.pet.name : t("calendar.blocked")}
                        </span>
                        <span className="wrap-break-word">{visit ? visit.reason : block.reason}</span>
                        {visit && ModeIcon && (
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <ModeIcon aria-hidden strokeWidth={1.5} className="size-4" />
                              {t(`visitMode.${visit.mode}`)}
                            </span>
                            <StatusBadge tone={VISIT_TONE[visit.status]}>{t(`status.visit.${visit.status}`)}</StatusBadge>
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
