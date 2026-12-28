"use client";

import { BanIcon, StethoscopeIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import type { AvailabilityRule, Clinic, Service, TimeOff, Visit } from "@/lib/clinic/data";
import { addDays, dateInZone, momentInZone, weekdayOf } from "@/lib/clinic/dates";
import { daySchema } from "@/lib/clinic/setup-schemas";
import { cn } from "@/lib/utils";
import { type Option, useUrlFilters } from "../filter";
import { useAvailability, useTimeOff, useVisits } from "../schedule-context";
import { ScreenHeader } from "../screen-header";
import { MODE_ICON } from "../visit-card";
import { BLOCK_CLASS, CalendarGrid, MODE_CLASS, OFF_HOURS_CLASS } from "./calendar-grid";
import { CalendarList } from "./calendar-list";
import { CalendarPanel, type Panel, type VisitChange } from "./calendar-panel";
import { CalendarToolbar } from "./calendar-toolbar";
import { type Column, columnContent } from "./columns";

const PERIOD_ID = "calendar-period";

export function Calendar({
  visits: savedVisits,
  loadedFrom,
  availability: savedAvailability,
  timeOff: savedTimeOff,
  services,
  vets,
  clinic,
  ownVetId,
  canManage,
  canBlockOwn,
  canNoShow,
  canAddStaff,
}: {
  visits: Visit[];
  /** The first day `visits` holds. */
  loadedFrom: string;
  availability: AvailabilityRule[];
  timeOff: TimeOff[];
  services: Service[];
  vets: Option[];
  clinic: Pick<Clinic, "now" | "timezone" | "locations" | "settings">;
  /** The signed-in person, when they are a vet. */
  ownVetId?: string;
  canManage: boolean;
  canBlockOwn: boolean;
  canNoShow: boolean;
  canAddStaff: boolean;
}) {
  const t = useTranslations("calendar");
  const tMode = useTranslations("visitMode");
  const tScreens = useTranslations("console.screens");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const locale = useLocale();
  const [filters, setFilters] = useUrlFilters();
  const [visits, saveVisit] = useVisits(savedVisits);
  const [availability] = useAvailability(savedAvailability);
  const [timeOff, setTimeOff] = useTimeOff(savedTimeOff);
  const [panel, setPanel] = useState<Panel | null>(null);
  // Belongs to the day it was about, so it goes when another day opens.
  const [notice, setNotice] = useState<{ text: string; date: string } | null>(null);

  const { timezone } = clinic;
  const today = dateInZone(clinic.now, timezone);
  const date = daySchema.safeParse(filters.get("date")).data ?? today;
  const view = filters.get("view") === "week" ? "week" : "day";
  const chosenVet = vets.find(({ id }) => id === filters.get("vet"));
  // A week shows one vet, so it needs one.
  const vet = chosenVet ?? (view === "week" ? (vets.find(({ id }) => id === ownVetId) ?? vets.at(0)) : undefined);

  const monday = addDays(date, -weekdayOf(date));
  const places =
    view === "week"
      ? Array.from({ length: 7 }, (_, index) => addDays(monday, index)).map((shown) => ({
          key: shown,
          title: format.dateTime(new Date(shown), { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }),
          note: shown === today ? t("today") : undefined,
          date: shown,
          vetId: vet?.id ?? "",
        }))
      : vets.filter(({ id }) => !vet || id === vet.id).map(({ id, name }) => ({ key: id, title: name, date, vetId: id }));
  const columns: Column[] = places.map((place) => ({
    ...place,
    isToday: place.date === today,
    ...columnContent(place, { availability, visits, timeOff }, timezone),
  }));
  // The date changes the address without asking the server, so older visits are asked for here.
  const router = useRouter();
  const isMissingVisits = (view === "week" ? monday : date) < loadedFrom;
  useEffect(() => {
    if (isMissingVisits) router.replace(`?${new URLSearchParams(window.location.search)}`, { scroll: false });
  }, [isMissingVisits, date, router]);
  const visitCount = columns.flatMap(({ entries }) => entries).filter(({ visit }) => visit).length;

  const zoneName = new Intl.DateTimeFormat(locale, { timeZone: timezone, timeZoneName: "short" })
    .formatToParts(new Date(momentInZone(date, "12:00", timezone)))
    .find(({ type }) => type === "timeZoneName")?.value;
  const period =
    view === "week"
      ? // Not dateTimeRange: servers and browsers put different spaces around its dash.
        t("weekPeriod", {
          from: format.dateTime(new Date(monday), { month: "long", day: "numeric", timeZone: "UTC" }),
          to: format.dateTime(new Date(addDays(monday, 6)), { dateStyle: "long", timeZone: "UTC" }),
        })
      : format.dateTime(new Date(date), { dateStyle: "full", timeZone: "UTC" });

  const blockableVets = vets.filter(({ id }) => canManage || (canBlockOwn && id === ownVetId));
  const isMovable = (visit: Visit) => canManage && visit.status === "booked";

  function open(next: Panel | null) {
    setNotice(null);
    setPanel(next);
  }

  /** Closes the panel, says what changed and goes there. Without a place the calendar stays where it is. */
  function finish(text: string, changed?: { startsAt: string; vetId: string }) {
    setPanel(null);
    const shownDate = changed ? dateInZone(changed.startsAt, timezone) : date;
    setNotice({ text, date: shownDate });
    if (changed) setFilters({ date: shownDate, ...(vet && { vet: changed.vetId }) });
  }

  function noticeAbout(visit: Visit, key: VisitChange) {
    return t(`notice.${key}`, {
      pet: visit.pet.name,
      vet: vets.find(({ id }) => id === visit.vetId)?.name ?? "",
      time: format.dateTime(new Date(visit.startsAt), {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: timezone,
        timeZoneName: "short",
      }),
    });
  }

  if (vets.length === 0) {
    return (
      <StateMessage icon={StethoscopeIcon} title={t("noVets.title")} body={t("noVets.body")}>
        {canAddStaff && (
          <Button asChild>
            <Link href="/clinic/settings/staff">{t("noVets.action")}</Link>
          </Button>
        )}
      </StateMessage>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ScreenHeader title={tScreens("calendar")} />
        <div className="flex flex-wrap gap-3">
          {canManage && (
            <Button variant="outline" asChild>
              <Link href="/clinic/calendar/availability">{t("weeklyHours")}</Link>
            </Button>
          )}
          {blockableVets.length > 0 && (
            <Button variant="outline" onClick={() => open({ kind: "block" })}>
              {t("blockTime")}
            </Button>
          )}
          {canManage && <Button onClick={() => open({ kind: "book" })}>{t("book")}</Button>}
        </div>
      </div>

      <CalendarToolbar view={view} date={date} vets={vets} vetId={vet?.id ?? ""} onChange={setFilters} />

      <section aria-labelledby={PERIOD_ID} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h2 id={PERIOD_ID} tabIndex={-1} className="font-display text-xl outline-none">
              {period}
            </h2>
            <p className="text-sm text-muted-foreground">
              {isMissingVisits ? tCommon("loading") : t("summary", { count: visitCount, zone: zoneName ?? timezone })}
            </p>
            <p role="status" className="text-sm">
              {notice?.date === date && notice.text}
            </p>
          </div>
          <ul aria-label={t("legend")} className="flex flex-wrap gap-x-4 gap-y-2 text-xs max-md:hidden">
            {(["video", "in_person"] as const).map((mode) => {
              const Icon = MODE_ICON[mode];
              return <LegendItem key={mode} icon={Icon} label={tMode(mode)} className={MODE_CLASS[mode]} />;
            })}
            <LegendItem icon={BanIcon} label={t("blocked")} className={BLOCK_CLASS} />
            <LegendItem label={t("offHours")} className={cn("border-border", OFF_HOURS_CLASS)} />
          </ul>
        </div>
        <CalendarGrid
          columns={columns}
          now={clinic.now}
          timeZone={timezone}
          canMove={isMovable}
          onOpenVisit={(visit) => open({ kind: "visit", visit })}
          onOpenBlock={(block) => open({ kind: "blocked", block })}
          onDropVisit={(visit, start) => open({ kind: "move", visit, start })}
        />
        <CalendarList
          columns={columns}
          onOpenVisit={(visit) => open({ kind: "visit", visit })}
          onOpenBlock={(block) => open({ kind: "blocked", block })}
        />
      </section>

      <CalendarPanel
        panel={panel}
        start={{ date: date < today ? today : date, vetId: vet?.id ?? "", time: "" }}
        visits={visits}
        availability={availability}
        timeOff={timeOff}
        services={services}
        vets={vets}
        blockableVets={blockableVets}
        clinic={clinic}
        canManage={canManage}
        canNoShow={canNoShow}
        focusAfter={PERIOD_ID}
        onChange={open}
        onSaveVisit={(visit, key) => {
          saveVisit(visit);
          finish(noticeAbout(visit, key), key === "booked" || key === "moved" ? visit : undefined);
        }}
        onBlock={(block) => {
          setTimeOff([...timeOff, block]);
          finish(t("notice.blocked"), block);
        }}
        onUnblock={(block) => {
          setTimeOff(timeOff.filter(({ id }) => id !== block.id));
          finish(t("notice.unblocked"));
        }}
      />
    </div>
  );
}

function LegendItem({ icon: Icon, label, className }: { icon?: typeof BanIcon; label: string; className: string }) {
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden className={cn("inline-flex size-6 items-center justify-center rounded-sm border", className)}>
        {Icon && <Icon strokeWidth={1.5} className="size-4" />}
      </span>
      {label}
    </li>
  );
}
