"use client";

import { CalendarOffIcon, SearchXIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import { BOARD_COLUMNS, boardColumn } from "@/lib/clinic/board";
import type { Clinic, Service, Visit } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { canMarkNoShow } from "@/lib/clinic/schedule";
import { EndVisitButton } from "./end-visit-button";
import { Filter, type Option, useUrlFilters } from "./filter";
import { useVisits } from "./schedule-context";
import { VisitCard, visitLinkId } from "./visit-card";

const VET_FILTER_ID = "filter-vet";

export function TodayBoard({
  visits: savedVisits,
  vets,
  services,
  clinic,
  canCheckIn,
  canNoShow,
}: {
  visits: Visit[];
  vets: Option[];
  services: Service[];
  clinic: Pick<Clinic, "now" | "timezone" | "locations" | "settings">;
  canCheckIn: boolean;
  canNoShow: boolean;
}) {
  const t = useTranslations("today");
  const [filters, setFilters] = useUrlFilters();
  const { now, timezone, locations } = clinic;
  const [visits, saveVisit] = useVisits(savedVisits);
  const [moved, setMoved] = useState<Visit | null>(null);

  // The button that was clicked disappears with the move, so focus follows the card to its new column.
  useEffect(() => {
    if (moved) document.getElementById(visitLinkId(moved.id))?.focus();
  }, [moved]);

  function setStatus(visit: Visit, status: "checked_in" | "no_show") {
    saveVisit({ ...visit, status });
    setMoved({ ...visit, status });
  }

  const vetId = vets.find((vet) => vet.id === filters.get("vet"))?.id ?? "";
  const locationId = locations.find((location) => location.id === filters.get("location"))?.id ?? "";

  const isFiltered = Boolean(vetId || locationId);

  const today = dateInZone(now, timezone);
  const boardVisits = visits.filter(
    (visit) => dateInZone(visit.startsAt, timezone) === today && boardColumn(visit) !== null,
  );
  const shown = boardVisits.filter(
    (visit) => (!vetId || visit.vetId === vetId) && (!locationId || visit.locationId === locationId),
  );

  function clearFilters() {
    setFilters({ vet: "", location: "" });
    // The button that was clicked disappears with the empty state.
    document.getElementById(VET_FILTER_ID)?.focus();
  }

  if (boardVisits.length === 0) {
    return <StateMessage icon={CalendarOffIcon} heading="h2" title={t("noVisits.title")} body={t("noVisits.body")} />;
  }

  return (
    <section aria-labelledby="board-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="board-title" className="font-display text-xl">
            {t("board.title")}
          </h2>
          <p role="status" className="text-sm text-muted-foreground">
            {t("board.shown", { count: shown.length })}
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-3 sm:w-auto">
          <Filter
            id={VET_FILTER_ID}
            label={t("filters.vet")}
            allLabel={t("filters.allVets")}
            options={vets}
            value={vetId}
            onChange={(vet) => setFilters({ vet })}
          />
          <Filter
            id="filter-location"
            label={t("filters.location")}
            allLabel={t("filters.allLocations")}
            options={locations}
            value={locationId}
            onChange={(location) => setFilters({ location })}
          />
        </div>
      </div>

      <p role="status" className="sr-only">
        {moved && t(moved.status === "no_show" ? "board.noShow" : "board.checkedIn", { pet: moved.pet.name })}
      </p>

      {shown.length === 0 ? (
        <StateMessage icon={SearchXIcon} heading="h3" title={t("empty.title")} body={t("empty.body")}>
          <Button variant="outline" onClick={clearFilters}>
            {t("empty.clear")}
          </Button>
        </StateMessage>
      ) : (
        <div className="grid items-start gap-x-3 gap-y-8 md:grid-cols-2 xl:grid-cols-5">
          {BOARD_COLUMNS.map((column) => {
            const columnVisits = shown.filter((visit) => boardColumn(visit) === column);
            return (
              <section key={column} id={column} aria-labelledby={`${column}-title`} className="min-w-0 scroll-mt-4">
                <h3
                  id={`${column}-title`}
                  className="mb-3 flex items-baseline justify-between gap-2 border-b border-input pb-2 text-sm font-semibold"
                >
                  {t(`board.columns.${column}`)}
                  <span className="font-mono text-sm font-normal text-muted-foreground">{columnVisits.length}</span>
                </h3>
                {columnVisits.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {isFiltered ? t("board.emptyColumnFiltered") : t(`board.emptyColumns.${column}`)}
                  </p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {columnVisits.map((visit) => (
                      <li key={visit.id}>
                        <VisitCard
                          visit={visit}
                          vetName={vets.find((vet) => vet.id === visit.vetId)?.name ?? ""}
                          timeZone={timezone}
                          onCheckIn={
                            canCheckIn && visit.status === "booked" && visit.mode === "in_person"
                              ? () => setStatus(visit, "checked_in")
                              : undefined
                          }
                          noShowButton={
                            canNoShow &&
                            canMarkNoShow(visit, now) && (
                              <EndVisitButton
                                visit={visit}
                                as="no_show"
                                services={services}
                                clinic={clinic}
                                onConfirm={() => setStatus(visit, "no_show")}
                              />
                            )
                          }
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
