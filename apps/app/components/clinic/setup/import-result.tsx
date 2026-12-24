"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { checkImport } from "@/lib/clinic/import";
import { formatPhone } from "@/lib/clinic/phone";
import { ImportHeading } from "./import-heading";
import { ImportProblems, MOST_SHOWN, problemRows } from "./import-problems";

const PREVIEW_ROWS = 5;

/** The dry run: what would be added, and what is wrong with the rest. */
export function ImportResult({
  result: { ready, skipped, problems },
  onBack,
  onAdd,
}: {
  result: ReturnType<typeof checkImport>;
  onBack: () => void;
  onAdd: () => void;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const preview = ready.slice(0, PREVIEW_ROWS);
  const counts = [
    { label: t("imports.result.ready"), count: ready.length },
    { label: t("imports.result.skipped"), count: skipped.length },
    { label: t("imports.result.problems"), count: problemRows(problems) },
  ];

  return (
    <section aria-labelledby="import-title" className="flex flex-col gap-8">
      <ImportHeading step={3} title={t("imports.result.title")} about={t("imports.result.about")} />
      <dl className="grid divide-y divide-border rounded-lg border border-border bg-card text-card-foreground sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {counts.map(({ label, count }) => (
          <div key={label} className="flex items-center justify-between gap-4 px-4 py-3 sm:flex-col-reverse sm:items-start sm:justify-end sm:gap-1">
            <dt className="text-sm">{label}</dt>
            <dd className="text-xl font-medium tabular-nums">{format.number(count)}</dd>
          </div>
        ))}
      </dl>

      {preview.length > 0 && (
        <section aria-labelledby="preview-title" className="flex flex-col gap-2">
          <h3 id="preview-title" className="font-medium">
            {t("imports.result.preview", { count: preview.length })}
          </h3>
          <p className="text-sm text-muted-foreground">{t("imports.result.previewAbout")}</p>
          <ul className="divide-y divide-border border-y border-border text-sm">
            {preview.map(({ name, species, breed, bornOn, weightKg, owner }, index) => (
              <li key={index} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-3">
                <div className="min-w-0 wrap-break-word">
                  <p className="font-medium">{name}</p>
                  <p className="text-muted-foreground">
                    {breed ? t("patients.petDetails", { species: t(`species.${species}`), breed }) : t(`species.${species}`)}
                  </p>
                </div>
                <div className="min-w-0 wrap-anywhere">
                  <p>{owner.fullName}</p>
                  {owner.email && <p className="text-muted-foreground">{owner.email}</p>}
                  {owner.phone && <p className="text-muted-foreground tabular-nums">{formatPhone(owner.phone)}</p>}
                </div>
                <div className="text-muted-foreground tabular-nums">
                  {bornOn && (
                    <p>
                      {t("imports.result.born", {
                        date: format.dateTime(new Date(bornOn), { dateStyle: "medium", timeZone: "UTC" }),
                      })}
                    </p>
                  )}
                  {weightKg && (
                    <p>{format.number(weightKg, { style: "unit", unit: "kilogram", maximumFractionDigits: 2 })}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-3">
        <Button disabled={ready.length === 0} onClick={onAdd}>
          {t("imports.result.add", { count: ready.length })}
        </Button>
        <Button variant="outline" onClick={onBack}>
          {t("imports.result.back")}
        </Button>
      </div>

      {problems.length > 0 && (
        <section aria-labelledby="problems-title" className="flex flex-col gap-2">
          <h3 id="problems-title" className="font-medium">
            {t("imports.result.problemsTitle")}
          </h3>
          <p className="max-w-prose text-sm text-muted-foreground">{t("imports.result.problemsAbout")}</p>
          <ImportProblems problems={problems} />
        </section>
      )}

      {skipped.length > 0 && (
        <section aria-labelledby="skipped-title" className="flex flex-col gap-2">
          <h3 id="skipped-title" className="font-medium">
            {t("imports.result.skippedTitle")}
          </h3>
          <p className="max-w-prose text-sm text-muted-foreground">{t("imports.result.skippedAbout")}</p>
          <ul className="divide-y divide-border border-y border-border text-sm">
            {skipped.slice(0, MOST_SHOWN).map(({ row, name }) => (
              <li key={row} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[5rem_minmax(0,1fr)]">
                <span className="font-mono text-muted-foreground">{t("imports.problems.row", { row })}</span>
                <span className="min-w-0 font-medium wrap-anywhere">{name}</span>
              </li>
            ))}
          </ul>
          {skipped.length > MOST_SHOWN && (
            <p className="text-sm">{t("imports.result.moreSkipped", { count: skipped.length - MOST_SHOWN })}</p>
          )}
        </section>
      )}
    </section>
  );
}
