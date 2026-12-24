import { useTranslations } from "next-intl";
import type { ImportProblem } from "@/lib/clinic/import";

// A file with the wrong column chosen has a problem in every row; the first ones already show why.
export const MOST_SHOWN = 100;

/** One row can have several problems. */
export const problemRows = (problems: ImportProblem[]) => new Set(problems.map(({ row }) => row)).size;

export function ImportProblems({ problems }: { problems: ImportProblem[] }) {
  const t = useTranslations("imports");
  return (
    <>
      <ul className="divide-y divide-border border-y border-border text-sm">
        {problems.slice(0, MOST_SHOWN).map(({ row, field, value }) => (
          <li key={`${row} ${field}`} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[5rem_minmax(0,1fr)_minmax(0,2fr)]">
            <p className="font-mono text-muted-foreground">{t("problems.row", { row })}</p>
            <p className="min-w-0 wrap-anywhere">
              <span className="block font-medium">{t(`fields.${field}`)}</span>
              {value || t("problems.empty")}
            </p>
            <p>{t(`problems.${field}`)}</p>
          </li>
        ))}
      </ul>
      {problems.length > MOST_SHOWN && (
        <p className="mt-2 text-sm">{t("problems.more", { count: problems.length - MOST_SHOWN })}</p>
      )}
    </>
  );
}
