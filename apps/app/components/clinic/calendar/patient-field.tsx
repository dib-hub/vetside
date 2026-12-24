"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { FieldError, TextField } from "@/components/shared/form-fields";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { PatientSummary } from "@/lib/clinic/patient-search";
import { cn } from "@/lib/utils";
import { usePatientSearch } from "../use-patient-search";

const ROW = "flex min-h-11 w-full flex-wrap items-center justify-between gap-x-4 rounded-sm px-2 py-2 text-left text-sm";

/** Finds and holds the pet a visit is for. */
export function PatientField({
  patient,
  error,
  searchRef,
  onChange,
}: {
  patient: PatientSummary | null;
  error?: string;
  searchRef: React.Ref<HTMLInputElement>;
  onChange: (patient: PatientSummary | null) => void;
}) {
  const t = useTranslations();
  const [text, setText] = useState("");
  const [isChanging, setIsChanging] = useState(false);
  const { query, isSearching, hasFailed, patients, total, retry } = usePatientSearch(text);
  const firstAlive = patients.find(({ deceasedOn }) => !deceasedOn);
  const isEmpty = query !== "" && !isSearching && !hasFailed && patients.length === 0;
  const petDetails = ({ species, breed }: PatientSummary) =>
    t("patients.petDetails", { species: t(`species.${species}`), breed });

  const nameOf = (option: PatientSummary) => (
    <span className="min-w-0 wrap-break-word">
      <span className="block font-medium">{option.name}</span>
      <span className="block text-muted-foreground">{petDetails(option)}</span>
    </span>
  );

  function choose(next: PatientSummary) {
    setText("");
    onChange(next);
  }

  if (patient) {
    return (
      <div className="flex items-center justify-between gap-4 border-y border-border py-3">
        <div className="min-w-0 text-sm wrap-break-word">
          <p className="text-base font-medium">{patient.name}</p>
          <p className="text-muted-foreground">{petDetails(patient)}</p>
          <p>{patient.owner.fullName}</p>
        </div>
        <Button
          variant="outline"
          type="button"
          onClick={() => {
            setIsChanging(true);
            onChange(null);
          }}
        >
          {t("calendar.form.changePatient")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <TextField
        ref={searchRef}
        label={t("calendar.form.patient")}
        hint={t("patients.searchHint")}
        error={error}
        type="search"
        autoComplete="off"
        maxLength={100}
        // "Change" is gone once this shows, so the focus comes here.
        autoFocus={isChanging}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          // Enter picks the first match instead of sending the half-filled form.
          event.preventDefault();
          if (!isSearching && firstAlive) choose(firstAlive);
        }}
      />
      <p role="status" className={isEmpty ? "text-sm wrap-anywhere" : "sr-only"}>
        {isEmpty && t("calendar.form.noPatient", { query })}
        {isSearching && t("quickSearch.searching")}
        {patients.length > 0 && !isSearching && t("patients.shown", { count: patients.length })}
      </p>
      {hasFailed && (
        <div className="flex flex-col items-start gap-3">
          <FieldError>{t("quickSearch.failed")}</FieldError>
          <Button variant="outline" type="button" onClick={retry}>
            {t("common.tryAgain")}
          </Button>
        </div>
      )}
      {patients.length > 0 && (
        <ul className="divide-y divide-border border-y border-border">
          {patients.map((option) => (
            <li key={option.id}>
              {option.deceasedOn ? (
                <div className={ROW}>
                  {nameOf(option)}
                  <StatusBadge tone="neutral">{t("patients.deceased")}</StatusBadge>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => choose(option)}
                  className={cn(
                    ROW,
                    "transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground",
                  )}
                >
                  {nameOf(option)}
                  <span className="min-w-0 wrap-break-word">{option.owner.fullName}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {total > patients.length && (
        <p className="text-sm text-muted-foreground">
          {t("calendar.form.morePatients", { shown: patients.length, total })}
        </p>
      )}
    </div>
  );
}
