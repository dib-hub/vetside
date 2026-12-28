"use client";

import { BanIcon, TriangleAlertIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import type { TimeOff, Visit } from "@/lib/clinic/data";
import { minutesOf, timeInZone, timeOfMinutes } from "@/lib/clinic/dates";
import { canMarkNoShow, DAY_MIN, SLOT_STEP_MIN } from "@/lib/clinic/schedule";
import { cn } from "@/lib/utils";
import { MODE_ICON } from "../visit-card";
import { type Column, shownHours } from "./columns";
import type { Place } from "./visit-form";

const REM_PER_MINUTE = 0.1;
// Colour by kind of visit. The two differ in lightness, and the icon says it too.
export const MODE_CLASS = {
  video: "border-primary bg-primary text-primary-foreground",
  in_person: "border-primary bg-secondary text-secondary-foreground",
};
export const BLOCK_CLASS = "border-dashed border-input bg-muted text-foreground";
// Hatched, because the two surfaces are nearly the same in dark mode.
export const OFF_HOURS_CLASS =
  "bg-muted bg-[repeating-linear-gradient(135deg,currentColor_0_1px,transparent_1px_8px)] text-border";

type Drag = { visit: Visit; minutes: number; grabbedAt: number; over: { key: string; from: number } | null };

/** The days or vets side by side against the hours. Phones get CalendarList instead. */
// shortcut: every vet gets a column in the day view, which gets narrow past about 6; let people pick vets when a clinic has more.
export function CalendarGrid({
  columns,
  now,
  timeZone,
  canMove,
  onOpenVisit,
  onOpenBlock,
  onDropVisit,
}: {
  columns: Column[];
  now: string;
  timeZone: string;
  canMove: (visit: Visit) => boolean;
  onOpenVisit: (visit: Visit) => void;
  onOpenBlock: (block: TimeOff) => void;
  onDropVisit: (visit: Visit, place: Place) => void;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const [drag, setDrag] = useState<Drag | null>(null);
  const shown = shownHours(columns);
  const nowMinutes = minutesOf(timeInZone(now, timeZone));
  const hours = Array.from({ length: (shown.to - shown.from) / 60 }, (_, index) => shown.from + index * 60);

  const clock = (minutes: number) =>
    format.dateTime(new Date(minutes * 60_000), { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
  const place = (from: number, to: number) => {
    const top = Math.max(from, shown.from);
    return {
      top: `${(top - shown.from) * REM_PER_MINUTE}rem`,
      height: `${(Math.min(to, shown.to) - top) * REM_PER_MINUTE}rem`,
    };
  };

  const placeInLane = ({ span, lane, lanes }: Column["entries"][number]) => ({
    ...place(span.from, span.to),
    left: `calc(${(lane / lanes) * 100}% + 0.25rem)`,
    width: `calc(${100 / lanes}% - 0.5rem)`,
  });

  /** Where the top of the dragged visit is, on the nearest quarter of an hour. */
  function minuteUnder(event: React.DragEvent, { minutes, grabbedAt }: Drag) {
    const { top, height } = event.currentTarget.getBoundingClientRect();
    const minute = shown.from + ((event.clientY - top - grabbedAt) / height) * (shown.to - shown.from);
    const nearest = Math.round(minute / SLOT_STEP_MIN) * SLOT_STEP_MIN;
    return Math.min(Math.max(nearest, shown.from), shown.to - minutes);
  }

  return (
    <div
      className="hidden rounded-lg border border-border bg-card text-card-foreground md:grid"
      style={{ gridTemplateColumns: `4rem repeat(${columns.length}, minmax(0, 1fr))` }}
    >
      <div aria-hidden>
        <div className="sticky top-16 z-20 h-14 rounded-tl-lg border-b border-input bg-card lg:top-0" />
        {hours.map((hour) => (
          <p
            key={hour}
            className="border-t border-border pt-1 pr-2 text-right text-xs text-muted-foreground tabular-nums first-of-type:border-t-0"
            style={{ height: `${60 * REM_PER_MINUTE}rem` }}
          >
            {format.dateTime(new Date(hour * 60_000), { hour: "numeric", timeZone: "UTC" })}
          </p>
        ))}
      </div>

      {columns.map((column) => (
        <section key={column.key} aria-labelledby={`grid-title-${column.key}`} className="min-w-0 border-l border-border">
          <h3
            id={`grid-title-${column.key}`}
            className="sticky top-16 z-20 flex h-14 flex-col justify-center border-b border-input bg-card px-2 text-sm font-semibold lg:top-0"
          >
            <span className="line-clamp-2 leading-tight">{column.title}</span>
            {column.note && <span className="text-xs font-normal">{column.note}</span>}
          </h3>
          <ul
            className={cn("relative", OFF_HOURS_CLASS)}
            style={{ height: `${(shown.to - shown.from) * REM_PER_MINUTE}rem` }}
            onDragOver={(event) => {
              if (!drag) return;
              event.preventDefault();
              const from = minuteUnder(event, drag);
              if (drag.over?.key !== column.key || drag.over.from !== from) {
                setDrag({ ...drag, over: { key: column.key, from } });
              }
            }}
            onDrop={(event) => {
              if (!drag) return;
              event.preventDefault();
              setDrag(null);
              const { date, vetId } = column;
              onDropVisit(drag.visit, { date, vetId, time: timeOfMinutes(minuteUnder(event, drag)) });
            }}
          >
            {column.hours.map(({ from, to }) => (
              <li key={from} aria-hidden className="absolute inset-x-0 bg-card" style={place(from, to)} />
            ))}
            {hours.slice(1).map((hour) => (
              <li
                key={`line-${hour}`}
                aria-hidden
                className="absolute inset-x-0 border-t border-border"
                style={{ top: place(hour, hour).top }}
              />
            ))}
            {column.isToday && nowMinutes >= shown.from && nowMinutes <= shown.to && (
              <li
                aria-hidden
                className="absolute inset-x-0 border-t-2 border-foreground"
                style={{ top: place(nowMinutes, nowMinutes).top }}
              />
            )}
            {column.entries.map((entry) => {
              const { visit, block, span } = entry;
              return visit ? (
                <VisitBlock
                  key={visit.id}
                  visit={visit}
                  time={clock(span.from)}
                  until={clock(span.to)}
                  style={placeInLane(entry)}
                  isLate={canMarkNoShow(visit, now)}
                  isDragged={drag?.visit.id === visit.id}
                  canDrag={canMove(visit)}
                  onOpen={() => onOpenVisit(visit)}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "move";
                    // Some browsers start no drag without data.
                    event.dataTransfer.setData("text/plain", visit.id);
                    const grabbedAt = event.clientY - event.currentTarget.getBoundingClientRect().top;
                    setDrag({ visit, minutes: span.to - span.from, grabbedAt, over: null });
                  }}
                  onDragEnd={() => setDrag(null)}
                />
              ) : (
                <li key={block.id} className="absolute" style={placeInLane(entry)}>
                  <button
                    type="button"
                    id={`grid-${block.id}-${column.key}`}
                    onClick={() => onOpenBlock(block)}
                    className={cn(
                      "flex h-full min-h-11 w-full flex-col items-start rounded-sm border px-2 py-1 text-left text-xs outline-none hover:border-ring focus-visible:ring-2 focus-visible:ring-ring active:bg-card",
                      BLOCK_CLASS,
                    )}
                  >
                    <span className="flex max-w-full items-center gap-1 text-sm font-medium">
                      <BanIcon aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
                      <span className="truncate">{t("calendar.blocked")}</span>
                    </span>
                    <span className="max-w-full truncate">
                      {span.from === 0 && span.to === DAY_MIN
                        ? t("calendar.allDay")
                        : t("calendar.range", { from: clock(span.from), until: clock(span.to) })}
                    </span>
                    <span className="max-w-full truncate">{block.reason}</span>
                  </button>
                </li>
              );
            })}
            {drag?.over?.key === column.key && (
              <li
                aria-hidden
                className="pointer-events-none absolute inset-x-1 z-20 rounded-sm border-2 border-dashed border-ring bg-card px-2 text-sm text-card-foreground font-medium tabular-nums"
                style={place(drag.over.from, drag.over.from + drag.minutes)}
              >
                {clock(drag.over.from)}
              </li>
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}

function VisitBlock({
  visit,
  time,
  until,
  style,
  isLate,
  isDragged,
  canDrag,
  onOpen,
  onDragStart,
  onDragEnd,
}: {
  visit: Visit;
  time: string;
  until: string;
  style: React.CSSProperties;
  /** Past its time and nobody checked in. */
  isLate: boolean;
  isDragged: boolean;
  canDrag: boolean;
  onOpen: () => void;
  onDragStart: (event: React.DragEvent) => void;
  onDragEnd: () => void;
}) {
  const t = useTranslations();
  const ModeIcon = MODE_ICON[visit.mode];
  // Booked and completed are what the time of day suggests, so they take up room only when it does not.
  const showsStatus = isLate || (visit.status !== "booked" && visit.status !== "completed");
  return (
    <li className="absolute" style={style}>
      <button
        type="button"
        id={`grid-${visit.id}`}
        draggable={canDrag}
        onClick={onOpen}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        className={cn(
          "flex h-full min-h-11 w-full flex-col items-start rounded-sm border px-2 py-0.5 text-left text-xs outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card active:border-foreground",
          MODE_CLASS[visit.mode],
          canDrag && "cursor-grab",
          isDragged && "opacity-50",
        )}
      >
        <span className="flex max-w-full items-center gap-1 text-sm font-medium">
          <ModeIcon aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
          <span className="truncate">{visit.pet.name}</span>
        </span>
        <span className="flex max-w-full gap-1.5 overflow-hidden tabular-nums">
          <span className="shrink-0">{time}</span>
          {showsStatus && (
            <span aria-hidden className="inline-flex min-w-0 items-center gap-1 font-medium">
              {visit.status === "no_show" && <TriangleAlertIcon strokeWidth={1.5} className="size-3.5 shrink-0" />}
              <span className="truncate">{t(`status.visit.${visit.status}`)}</span>
            </span>
          )}
          <span className="sr-only">
            {t("calendar.visitDetails", {
              until,
              mode: t(`visitMode.${visit.mode}`),
              status: t(`status.visit.${visit.status}`),
            })}
          </span>
          <span className="truncate max-lg:hidden">{visit.reason}</span>
        </span>
      </button>
    </li>
  );
}
