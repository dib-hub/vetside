"use client";

import { CalendarOffIcon, SearchXIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { BOARD_COLUMNS, boardColumn } from "@/lib/clinic/board";
import type { Visit } from "@/lib/clinic/data";
import { VisitCard, visitLinkId } from "./visit-card";

type Option = { id: string; name: string };

const VET_FILTER_ID = "filter-vet";

export function TodayBoard({
  visits,
  vets,
  locations,
  timeZone,
  canCheckIn,
}: {
  visits: Visit[];
  vets: Option[];
  locations: Option[];
  timeZone: string;
  canCheckIn: boolean;
}) {
  const t = useTranslations("today");
  const searchParams = useSearchParams();
  // shortcut: check-ins live in this tab only, replace with the check-in action when the backend exists.
  const [checkedIn, setCheckedIn] = useState<Visit[]>([]);
  const lastCheckedIn = checkedIn.at(-1);

  // The button that was clicked disappears with the move, so focus follows the card to its new column.
  useEffect(() => {
    if (lastCheckedIn) document.getElementById(visitLinkId(lastCheckedIn.id))?.focus();
  }, [lastCheckedIn]);

  const vetId = vets.find((vet) => vet.id === searchParams.get("vet"))?.id ?? "";
  const locationId = locations.find((location) => location.id === searchParams.get("location"))?.id ?? "";

  const isFiltered = Boolean(vetId || locationId);

  const boardVisits = visits
    .map((visit) => (checkedIn.some(({ id }) => id === visit.id) ? { ...visit, status: "checked_in" as const } : visit))
    .filter((visit) => boardColumn(visit) !== null);
  const shown = boardVisits.filter(
    (visit) => (!vetId || visit.vetId === vetId) && (!locationId || visit.locationId === locationId),
  );

  function setFilters(next: Record<string, string>) {
    // Not `searchParams`: it lags behind, and a second quick change would drop the first.
    const params = new URLSearchParams(window.location.search);
    for (const [name, value] of Object.entries(next)) {
      if (value) params.set(name, value);
      else params.delete(name);
    }
    // Filtering needs nothing from the server, so only the URL changes.
    window.history.replaceState(null, "", params.size > 0 ? `?${params}` : window.location.pathname);
  }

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
        {lastCheckedIn && t("board.checkedIn", { pet: lastCheckedIn.pet.name })}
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
                          timeZone={timeZone}
                          onCheckIn={
                            canCheckIn && visit.status === "booked" && visit.mode === "in_person"
                              ? () => setCheckedIn((previous) => [...previous, visit])
                              : undefined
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

function Filter({
  id,
  label,
  allLabel,
  options,
  value,
  onChange,
}: {
  id: string;
  label: string;
  allLabel: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex min-w-36 flex-1 flex-col gap-1 sm:w-44 sm:flex-none">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <NativeSelect id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
