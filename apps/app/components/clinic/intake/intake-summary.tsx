import { useTranslations } from "next-intl";
import type { IntakeSummary as Summary } from "@/lib/clinic/data";

export const LISTS = ["keyHistory", "currentMeds", "allergies", "missingInfo", "questionsForVet"] as const;

/** What the vet reads before the visit. */
export function IntakeSummary({ summary }: { summary: Summary }) {
  const t = useTranslations();
  // Silence about medicines or allergies must not read as "none". The other lists may be empty.
  const emptyText = { currentMeds: t("intake.summary.noMedicines"), allergies: t("intake.summary.noAllergies") };
  const rows = [
    { key: "presentingProblem", items: [summary.presentingProblem], emptyText: "" },
    { key: "duration", items: [summary.duration], emptyText: "" },
    ...LISTS.map((key) => ({ key, items: summary[key], emptyText: key in emptyText ? emptyText[key as "allergies"] : "" })),
  ] as const;

  return (
    <dl className="@container divide-y divide-border border-y border-border text-sm">
      {rows
        .filter(({ items, emptyText: empty }) => items.length > 0 || empty)
        .map(({ key, items, emptyText: empty }) => (
          <div key={key} className="grid gap-x-6 gap-y-1 py-3 @lg:grid-cols-[11rem_minmax(0,1fr)]">
            <dt className="text-muted-foreground">{t(`intake.summary.${key}`)}</dt>
            {items.length === 0 && <dd>{empty}</dd>}
            {items.map((item) => (
              <dd key={item} className="min-w-0 wrap-break-word @lg:col-start-2">
                {item}
              </dd>
            ))}
          </div>
        ))}
    </dl>
  );
}
