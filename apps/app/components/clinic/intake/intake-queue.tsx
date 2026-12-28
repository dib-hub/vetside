"use client";

import { STATUS } from "@repo/core";
import { ClipboardListIcon, SearchXIcon } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { StateMessage } from "@/components/shared/state-message";
import { INTAKE_TONE, StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Visit } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { Filter, type Option, useUrlFilters } from "../filter";
import { useVisits } from "../schedule-context";
import { MODE_ICON } from "../visit-card";
import { OwnerTime, useStartTime } from "../visit-time";

const STATUS_FILTER_ID = "intake-status";

/** The intakes of every visit that still has to happen, by day. */
export function IntakeQueue({ visits: saved, vets, timeZone }: { visits: Visit[]; vets: Option[]; timeZone: string }) {
  const t = useTranslations();
  const format = useFormatter();
  const startTime = useStartTime();
  const [filters, setFilters] = useUrlFilters();
  const [visits] = useVisits(saved);

  const status = STATUS.intake.find((key) => key === filters.get("status")) ?? "";
  const vetId = vets.find(({ id }) => id === filters.get("vet"))?.id ?? "";
  const upcoming = visits.filter((visit) => visit.status === "booked" || visit.status === "checked_in");
  const shown = upcoming.filter((visit) => (!status || visit.intakeStatus === status) && (!vetId || visit.vetId === vetId));
  const days = Map.groupBy(shown, ({ startsAt }) => dateInZone(startsAt, timeZone));

  if (upcoming.length === 0) {
    return (
      <StateMessage icon={ClipboardListIcon} heading="h2" title={t("intake.none.title")} body={t("intake.none.body")}>
        <Button variant="outline" asChild>
          <Link href="/clinic/calendar">{t("intake.none.calendar")}</Link>
        </Button>
      </StateMessage>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p role="status" className="text-sm text-muted-foreground">
          {t("intake.shown", { count: shown.length })}
        </p>
        <div className="flex w-full flex-wrap gap-3 sm:w-auto">
          <Filter
            id={STATUS_FILTER_ID}
            label={t("intake.filters.status")}
            allLabel={t("intake.filters.allStatuses")}
            options={STATUS.intake.map((key) => ({ id: key, name: t(`status.intake.${key}`) }))}
            value={status}
            onChange={(next) => setFilters({ status: next })}
          />
          <Filter
            id="intake-vet"
            label={t("today.filters.vet")}
            allLabel={t("today.filters.allVets")}
            options={vets}
            value={vetId}
            onChange={(vet) => setFilters({ vet })}
          />
        </div>
      </div>

      {shown.length === 0 && (
        <StateMessage icon={SearchXIcon} heading="h2" title={t("intake.empty.title")} body={t("intake.empty.body")}>
          <Button
            variant="outline"
            onClick={() => {
              setFilters({ status: "", vet: "" });
              // The button that was clicked disappears with the empty state.
              document.getElementById(STATUS_FILTER_ID)?.focus();
            }}
          >
            {t("intake.empty.clear")}
          </Button>
        </StateMessage>
      )}

      {[...days].map(([day, dayVisits]) => (
        <section key={day} aria-labelledby={`day-${day}`}>
          <h2 id={`day-${day}`} className="mb-2 font-display text-xl">
            {format.dateTime(new Date(day), { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })}
          </h2>
          <ul className="divide-y divide-border border-y border-border">
            {dayVisits.map((visit) => {
              const ModeIcon = MODE_ICON[visit.mode];
              return (
                <li key={visit.id}>
                  <Link
                    href={`/clinic/intake/${visit.id}`}
                    className="grid items-center gap-x-6 gap-y-1 rounded-sm px-2 py-3 text-sm transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground md:grid-cols-[8rem_minmax(0,1fr)_10rem_11rem]"
                  >
                    <span>
                      <time dateTime={visit.startsAt} className="font-medium tabular-nums">
                        {startTime(visit, timeZone)}
                      </time>
                      <OwnerTime visit={visit} timeZone={timeZone} />
                    </span>
                    <span className="min-w-0 wrap-break-word">
                      <span className="block text-base font-medium">{visit.pet.name}</span>
                      <span className="block">{visit.reason}</span>
                    </span>
                    <span className="min-w-0 text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <ModeIcon aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
                        {t(`visitMode.${visit.mode}`)}
                      </span>
                      <span className="block">{vets.find(({ id }) => id === visit.vetId)?.name}</span>
                    </span>
                    <StatusBadge tone={INTAKE_TONE[visit.intakeStatus]}>{t(`status.intake.${visit.intakeStatus}`)}</StatusBadge>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
