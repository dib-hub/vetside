"use client";

import { CircleCheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { FieldError } from "@/components/shared/form-fields";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import { type CsvError, readCsv } from "@/lib/clinic/csv";
import type { ImportRun } from "@/lib/clinic/data";
import { checkImport, guessMapping, type KnownPatient } from "@/lib/clinic/import";
import type { ImportMapping } from "@/lib/clinic/setup-schemas";
import type { Option } from "../filter";
import { ReadOnlyNote, useReadOnly } from "../read-only";
import { FinishStep } from "./finish-step";
import { ImportColumns } from "./import-columns";
import { ImportHeading } from "./import-heading";
import { ImportHistory } from "./import-history";
import { ImportResult } from "./import-result";

const SAMPLE_FILE = "patients-sample.csv";

type OpenFile = { name: string; rows: string[][]; mapping: ImportMapping };
type Step =
  | { name: "file" }
  | { name: "columns"; file: OpenFile }
  | { name: "result"; file: OpenFile; result: ReturnType<typeof checkImport> }
  | { name: "done"; added: number };

/** Brings patients in from a CSV file: choose it, match its columns, check the result, add. */
// shortcut: checks the file in the browser and adds it to the history in this tab only, import on the server when the backend exists.
export function ImportManager({
  history,
  known,
  people,
  viewerId,
  country,
  now,
  today,
  timeZone,
}: {
  history: ImportRun[];
  known: KnownPatient[];
  people: Option[];
  viewerId: string;
  country: string;
  now: string;
  today: string;
  timeZone: string;
}) {
  const t = useTranslations();
  const isReadOnly = useReadOnly();
  const [step, setStep] = useState<Step>({ name: "file" });
  const [added, setAdded] = useState<ImportRun[]>([]);
  const [error, setError] = useState<CsvError | "unreadable" | null>(null);
  const [isReading, startReading] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  // The button that was pressed is gone with the last step.
  const area = useRef<HTMLDivElement>(null);
  const hasMoved = useRef(false);
  useEffect(() => {
    if (hasMoved.current) area.current?.querySelector("h2")?.focus();
  }, [step]);
  function goTo(next: Step) {
    hasMoved.current = true;
    setStep(next);
  }

  function open(name: string, load: () => Promise<Blob>) {
    // Cleared first, so the same error on the next file is announced again.
    setError(null);
    startReading(async () => {
      const csv = await load().then(readCsv).catch(() => ({ error: "unreadable" as const }));
      if ("error" in csv) setError(csv.error);
      else goTo({ name: "columns", file: { name, rows: csv.rows, mapping: guessMapping(csv.rows[0], country) } });
    });
  }

  function finish(file: OpenFile, { ready, skipped, problems }: ReturnType<typeof checkImport>) {
    const run = { id: crypto.randomUUID(), fileName: file.name, importedAt: now, importedById: viewerId };
    setAdded((runs) => [{ ...run, added: ready.length, skipped: skipped.length, problems }, ...runs]);
    goTo({ name: "done", added: ready.length });
  }

  return (
    <div className="flex flex-col gap-12">
      {isReadOnly ? (
        <ReadOnlyNote />
      ) : (
        <div ref={area}>
          {step.name === "file" && (
            <section aria-labelledby="import-title" className="flex flex-col items-start gap-6">
              <ImportHeading step={1} title={t("imports.file.title")} about={t("imports.file.about")} />
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => input.current?.click()}>{t("imports.file.choose")}</Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    open(SAMPLE_FILE, async () => {
                      const response = await fetch(`/demo/${SAMPLE_FILE}`);
                      if (!response.ok) throw new Error(`The sample file answered ${response.status}`);
                      return response.blob();
                    })
                  }
                >
                  {t("imports.file.sample")}
                </Button>
                <input
                  ref={input}
                  type="file"
                  hidden
                  accept=".csv,text/csv"
                  onChange={({ target }) => {
                    const file = target.files?.[0];
                    // Lets the same file be chosen again after it was corrected.
                    target.value = "";
                    if (file) open(file.name, async () => file);
                  }}
                />
              </div>
              <p role="status" className="text-sm empty:sr-only">
                {isReading && t("imports.file.reading")}
              </p>
              {error && <FieldError>{t(`imports.file.errors.${error}`)}</FieldError>}
            </section>
          )}
          {step.name === "columns" && (
            <ImportColumns
              fileName={step.file.name}
              rows={step.file.rows}
              mapping={step.file.mapping}
              onBack={() => goTo({ name: "file" })}
              onCheck={(mapping) => {
                const file = { ...step.file, mapping };
                goTo({ name: "result", file, result: checkImport(file.rows, mapping, known, today) });
              }}
            />
          )}
          {step.name === "result" && (
            <ImportResult
              result={step.result}
              onBack={() => goTo({ name: "columns", file: step.file })}
              onAdd={() => finish(step.file, step.result)}
            />
          )}
          {step.name === "done" && (
            <StateMessage
              icon={CircleCheckIcon}
              heading="h2"
              title={t("imports.done.title", { count: step.added })}
              body={t("imports.done.body")}
            >
              <Button variant="outline" onClick={() => goTo({ name: "file" })}>
                {t("imports.done.again")}
              </Button>
            </StateMessage>
          )}
        </div>
      )}

      <ImportHistory runs={[...added, ...history]} people={people} timeZone={timeZone} />
      <FinishStep step="imports" variant="outline">
        {t("setup.continue")}
      </FinishStep>
    </div>
  );
}
