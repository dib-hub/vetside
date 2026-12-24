"use client";

import { STATUS } from "@repo/core";
import { HeartPulseIcon, SearchXIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { ChoiceField, FieldError, TextField } from "@/components/shared/form-fields";
import { StateMessage } from "@/components/shared/state-message";
import { AlertDialog, AlertDialogContent } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { VcprEvent } from "@/lib/clinic/data";
import { type PatientSummary, searchPatients } from "@/lib/clinic/patient-search";
import type { RegionCode } from "@/lib/clinic/regions";
import { bySoonestEnd, lastExam, type VcprValidity, vcprStatus } from "@/lib/clinic/vcpr";
import { Filter, useTypedFilter, useUrlFilters } from "../filter";
import { useTabList } from "../tab-data";
import { useAllExams } from "../visit-files";
import { useBlocker } from "../visits/use-blocker";
import { VcprTable } from "./vcpr-table";

/** An exam reminder that was sent. The id is the patient's. */
type ExamReminder = { id: string; sentOn: string };

export type TrackedPatient = PatientSummary & {
  region: RegionCode;
  /** Null when no checked rule says how long the relationship lasts there. */
  validity: VcprValidity | null;
};

// shortcut: every patient is sent and filtered in the browser, filter and page in the database past about 1,000 patients.
export function VcprTracker({
  patients,
  exams: savedExams,
  today,
  canRemind,
}: {
  patients: TrackedPatient[];
  exams: VcprEvent[];
  today: string;
  canRemind: boolean;
}) {
  const t = useTranslations("vcprTracker");
  const tPatients = useTranslations("patients");
  const tStatus = useTranslations("status.vcpr");
  const tRegions = useTranslations("regions");
  const format = useFormatter();
  const searchBox = useRef<HTMLDivElement>(null);
  const sendButton = useRef<HTMLButtonElement>(null);
  const [filters, setFilters] = useUrlFilters();
  const [query, setQuery] = useTypedFilter("q");
  const [picked, setPicked] = useState<string[]>([]);
  const [isAsking, setIsAsking] = useState(false);
  const [sentCount, setSentCount] = useState(0);
  const [reminders, saveReminder] = useTabList<ExamReminder>("vcpr-reminders", []);
  const exams = useAllExams(savedExams);

  const regions = [...new Set(patients.map((patient) => patient.region))]
    .map((code) => ({ id: code, name: tRegions(code) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const region = regions.find(({ id }) => id === filters.get("region"))?.id ?? "";
  const status = STATUS.vcpr.find((name) => name === filters.get("status")) ?? "";

  const rows = searchPatients(
    patients
      .map((patient) => {
        const events = exams.filter(({ patientId }) => patientId === patient.id);
        return {
          ...patient,
          inPersonOn: lastExam(events, "in_person_exam"),
          videoOn: lastExam(events, "video_exam"),
          remindedOn: reminders.find(({ id }) => id === patient.id)?.sentOn,
          ...vcprStatus(events, patient.validity, today),
        };
      })
      .filter((row) => (!status || row.status === status) && (!region || row.region === region))
      .sort(bySoonestEnd),
    query,
  );

  // Someone who is filtered away must not get a reminder that nobody can see coming.
  const selected = rows.filter(({ id }) => picked.includes(id));
  const toRemind = selected.filter(({ deceasedOn, remindedOn }) => !deceasedOn && !remindedOn);
  const validCount = toRemind.filter(({ status }) => status === "valid").length;
  const leftOut = selected
    .filter((row) => !toRemind.includes(row))
    .map(({ name, deceasedOn }) => t(deceasedOn ? "died" : "alreadyReminded", { pet: name }));
  const leftOutText = leftOut.length > 0 ? t("leftOut", { names: format.list(leftOut) }) : "";
  const blocker = useBlocker(
    selected.length === 0 ? t("chooseFirst") : toRemind.length === 0 ? t("nobodyLeft", { leftOut: leftOutText }) : null,
  );

  function pick(ids: string[]) {
    setPicked(ids);
    setSentCount(0);
  }

  // shortcut: keeps the reminders in this tab, send them from a server action when the backend exists.
  function send() {
    for (const { id } of toRemind) saveReminder({ id, sentOn: today });
    setSentCount(toRemind.length);
    setPicked([]);
  }

  if (patients.length === 0) {
    return <StateMessage icon={HeartPulseIcon} heading="h2" title={tPatients("none.title")} body={tPatients("none.body")} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start gap-3">
        <div ref={searchBox} className="w-full max-w-md md:w-64">
          <TextField
            label={tPatients("search")}
            hint={tPatients("searchHint")}
            type="search"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Filter
          id="filter-status"
          label={t("status")}
          allLabel={t("allStatuses")}
          options={STATUS.vcpr.map((name) => ({ id: name, name: tStatus(name) }))}
          value={status}
          onChange={(value) => setFilters({ status: value })}
        />
        <Filter
          id="filter-region"
          label={t("region")}
          allLabel={t("allRegions")}
          options={regions}
          value={region}
          onChange={(value) => setFilters({ region: value })}
        />
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {tPatients("shown", { count: rows.length })}
      </p>

      {canRemind && (
        // Stays when the list is empty: it holds the message about what was sent.
        <div className="flex flex-col gap-3">
          {rows.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <ChoiceField
                type="checkbox"
                label={t("selectAll")}
                checked={selected.length === rows.length}
                ref={(box) => {
                  if (box) box.indeterminate = selected.length > 0 && selected.length < rows.length;
                }}
                onChange={(event) => pick(event.target.checked ? rows.map(({ id }) => id) : [])}
              />
              <p className="text-sm text-muted-foreground tabular-nums">{t("selected", { count: selected.length })}</p>
              <Button ref={sendButton} onClick={() => !blocker.isBlocked() && setIsAsking(true)}>
                {t("remind")}
              </Button>
            </div>
          )}
          {blocker.shown && <FieldError>{blocker.shown}</FieldError>}
          <p role="status" className="text-sm empty:sr-only">
            {sentCount > 0 && t("done", { count: sentCount })}
          </p>
          <AlertDialog open={isAsking} onOpenChange={setIsAsking}>
            <AlertDialogContent
              title={t("confirm.title", { count: toRemind.length })}
              body={[t("confirm.body", { names: format.list(toRemind.map(({ name }) => name)) }), validCount > 0 && t("confirm.valid", { count: validCount }), leftOutText, t("confirm.demo")]
                .filter(Boolean)
                .join(" ")}
              cancelLabel={t("confirm.cancel")}
              confirm={<Button onClick={send}>{t("remind")}</Button>}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                sendButton.current?.focus();
              }}
            />
          </AlertDialog>
        </div>
      )}

      {rows.length === 0 ? (
        <StateMessage icon={SearchXIcon} heading="h2" title={t("empty.title")} body={t("empty.body")}>
          <Button
            variant="outline"
            onClick={() => {
              setFilters({ status: "", region: "" });
              setQuery("");
              // The button that was clicked disappears with the empty state.
              searchBox.current?.querySelector("input")?.focus();
            }}
          >
            {t("empty.clear")}
          </Button>
        </StateMessage>
      ) : (
        <VcprTable
          rows={rows}
          picked={picked}
          onPick={canRemind ? (id) => pick(picked.includes(id) ? picked.filter((other) => other !== id) : [...picked, id]) : undefined}
        />
      )}
    </div>
  );
}
