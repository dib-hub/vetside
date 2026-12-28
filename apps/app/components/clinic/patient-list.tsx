"use client";

import { HeartPulseIcon, SearchXIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { TextField } from "@/components/shared/form-fields";
import { StateMessage } from "@/components/shared/state-message";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { type PatientSummary, searchPatients } from "@/lib/clinic/patient-search";
import { formatPhone } from "@/lib/clinic/phone";
import { useTypedFilter } from "./filter";

const COLUMNS = "md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_9rem_9rem] md:gap-x-6";

// shortcut: the whole list is sent and searched in the browser, search and page through it in the database past about 1,000 patients.
export function PatientList({ patients, canImport }: { patients: PatientSummary[]; canImport: boolean }) {
  const t = useTranslations();
  const searchBox = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useTypedFilter("q");
  const shown = searchPatients(patients, query);

  if (patients.length === 0) {
    return (
      <StateMessage icon={HeartPulseIcon} heading="h2" title={t("patients.none.title")} body={t("patients.none.body")}>
        {canImport && (
          <Button asChild>
            <Link href="/clinic/settings/imports">{t("patients.none.import")}</Link>
          </Button>
        )}
      </StateMessage>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div ref={searchBox} className="max-w-md">
        <TextField
          label={t("patients.search")}
          hint={t("patients.searchHint")}
          type="search"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {t("patients.shown", { count: shown.length })}
      </p>

      {shown.length === 0 ? (
        <StateMessage
          icon={SearchXIcon}
          heading="h2"
          title={t("patients.empty.title")}
          body={t("patients.empty.body")}
        >
          <Button
            variant="outline"
            onClick={() => {
              setQuery("");
              // The button that was clicked disappears with the empty state.
              searchBox.current?.querySelector("input")?.focus();
            }}
          >
            {t("patients.empty.clear")}
          </Button>
        </StateMessage>
      ) : (
        <div>
          {/* The rows name their own content, so the headings are for the eye only. */}
          <div aria-hidden className={`hidden px-2 pb-2 text-sm text-muted-foreground md:grid ${COLUMNS}`}>
            <span>{t("patients.columns.pet")}</span>
            <span>{t("patients.columns.owner")}</span>
            <span>{t("patients.columns.phone")}</span>
            <span>{t("patients.columns.microchip")}</span>
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {shown.map(({ id, name, species, breed, microchip, deceasedOn, owner }) => (
              <li key={id}>
                <Link
                  href={`/clinic/patients/${id}`}
                  className={`grid items-center gap-y-1 rounded-sm px-2 py-3 text-sm transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground ${COLUMNS}`}
                >
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-x-2">
                      <span className="min-w-0 text-base font-medium wrap-break-word">{name}</span>
                      {deceasedOn && <StatusBadge tone="neutral">{t("patients.deceased")}</StatusBadge>}
                    </span>
                    <span className="block text-muted-foreground">
                      {t("patients.petDetails", { species: t(`species.${species}`), breed })}
                    </span>
                  </span>
                  <span className="min-w-0 wrap-break-word">{owner.fullName}</span>
                  <span className="tabular-nums">{formatPhone(owner.phone)}</span>
                  <span className="font-mono text-muted-foreground">
                    {microchip && <span className="font-sans md:sr-only">{t("patients.columns.microchip")} </span>}
                    {microchip ?? <span className="font-sans">{t("patients.noMicrochip")}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
