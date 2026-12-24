import { ChevronRightIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { ImportRun } from "@/lib/clinic/data";
import type { Option } from "../filter";
import { ImportProblems, problemRows } from "./import-problems";

export function ImportHistory({ runs, people, timeZone }: { runs: ImportRun[]; people: Option[]; timeZone: string }) {
  const t = useTranslations();
  const format = useFormatter();
  return (
    <section aria-labelledby="history-title">
      <h2 id="history-title" className="mb-2 font-display text-xl">
        {t("imports.history.title")}
      </h2>
      {runs.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("imports.history.none")}</p>
      ) : (
        <ol className="divide-y divide-border border-y border-border text-sm">
          {runs.map(({ id, fileName, importedAt, importedById, added, skipped, problems }) => (
            <li key={id} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[14rem_minmax(0,1fr)]">
              <time dateTime={importedAt} className="font-mono text-muted-foreground">
                {format.dateTime(new Date(importedAt), {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  timeZone,
                  timeZoneName: "short",
                })}
              </time>
              <div className="min-w-0">
                <p className="font-medium wrap-anywhere">{fileName}</p>
                <p className="text-muted-foreground">
                  {people.find((person) => person.id === importedById)?.name ?? t("auditLog.unknownPerson")}
                </p>
                <ul className="flex flex-wrap gap-x-4 tabular-nums">
                  <li>{t("imports.history.added", { count: added })}</li>
                  <li>{t("imports.history.skipped", { count: skipped })}</li>
                  <li>{t("imports.history.problems", { count: problemRows(problems) })}</li>
                </ul>
                {problems.length > 0 && (
                  <details className="group">
                    <summary className="-mx-2 inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-sm px-2 font-medium text-primary outline-none hover:text-primary-hover hover:underline focus-visible:ring-2 focus-visible:ring-ring active:text-foreground [&::-webkit-details-marker]:hidden">
                      <ChevronRightIcon
                        aria-hidden
                        strokeWidth={1.5}
                        className="size-4 transition-transform duration-150 ease-out group-open:rotate-90"
                      />
                      {t("imports.history.show")}
                    </summary>
                    <ImportProblems problems={problems} />
                  </details>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
