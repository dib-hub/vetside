"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import { addDays } from "@/lib/clinic/dates";
import { Filter, type Option, useTypedFilter } from "../filter";

const VIEWS = ["day", "week"] as const;
export type View = (typeof VIEWS)[number];

/** Chooses the view, the date and the vet. An empty value goes back to the default. */
export function CalendarToolbar({
  view,
  date,
  vets,
  vetId,
  onChange,
}: {
  view: View;
  date: string;
  vets: Option[];
  vetId: string;
  onChange: (next: Partial<Record<"view" | "date" | "vet", string>>) => void;
}) {
  const t = useTranslations("calendar");
  const [typedDate, setTypedDate] = useTypedFilter("date");
  const move = (steps: number) => onChange({ date: addDays(date, steps * (view === "week" ? 7 : 1)) });

  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
      <fieldset className="flex">
        <legend className="sr-only">{t("view")}</legend>
        {VIEWS.map((option) => (
          <Button
            key={option}
            variant="outline"
            aria-pressed={view === option}
            onClick={() => onChange({ view: option === "day" ? "" : option })}
            className="first-of-type:rounded-r-none last-of-type:-ml-px last-of-type:rounded-l-none focus-visible:z-10 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {t(`views.${option}`)}
          </Button>
        ))}
      </fieldset>
      <div className="flex gap-2">
        <Button variant="outline" size="icon" aria-label={t(`previous.${view}`)} onClick={() => move(-1)}>
          <ChevronLeftIcon aria-hidden strokeWidth={1.5} />
        </Button>
        <Button variant="outline" onClick={() => onChange({ date: "" })}>
          {t("today")}
        </Button>
        <Button variant="outline" size="icon" aria-label={t(`next.${view}`)} onClick={() => move(1)}>
          <ChevronRightIcon aria-hidden strokeWidth={1.5} />
        </Button>
      </div>
      <div className="flex min-w-36 flex-1 flex-col gap-2 sm:w-44 sm:flex-none">
        <label htmlFor="calendar-date" className="text-sm font-medium">
          {t("goTo")}
        </label>
        <Input
          id="calendar-date"
          type="date"
          className="text-sm"
          value={typedDate || date}
          onChange={(event) => setTypedDate(event.target.value)}
        />
      </div>
      <Filter
        id="calendar-vet"
        label={t("vet")}
        allLabel={view === "day" ? t("allVets") : undefined}
        options={vets}
        value={vetId}
        onChange={(next) => onChange({ vet: next })}
      />
    </div>
  );
}
