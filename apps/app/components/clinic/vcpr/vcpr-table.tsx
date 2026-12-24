import type { Status } from "@repo/core";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { StatusBadge, VCPR_TONE } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import type { TrackedPatient } from "./vcpr-tracker";

type Row = TrackedPatient & {
  inPersonOn?: string;
  videoOn?: string;
  remindedOn?: string;
  status: Status<"vcpr">;
  validUntil: string | null;
};

const COLUMNS = ["patient", "inPerson", "video", "rule", "validUntil", "status"] as const;

/** A table where there is room for one, and a list of rows with their labels where there is not. */
export function VcprTable({
  rows,
  picked,
  onPick,
}: {
  rows: Row[];
  picked: string[];
  /** Left out for people who may only look. */
  onPick?: (id: string) => void;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const day = (date?: string | null) => date && format.dateTime(new Date(date), { dateStyle: "medium", timeZone: "UTC" });

  return (
    // Browsers drop the table semantics when the display changes, so the roles are written out.
    <div className="@container">
      <table role="table" className="block w-full border-y border-border text-left text-sm @2xl:table">
        <caption className="sr-only">{t("vcprTracker.caption")}</caption>
        <thead role="rowgroup" className="sr-only @2xl:not-sr-only @2xl:table-header-group">
          <tr role="row">
            {onPick && (
              <th role="columnheader" scope="col">
                <span className="sr-only">{t("vcprTracker.columns.select")}</span>
              </th>
            )}
            {COLUMNS.map((column) => (
              <th
                key={column}
                role="columnheader"
                scope="col"
                className="px-2 @4xl:px-3 py-2 align-bottom font-normal text-muted-foreground"
              >
                {t(`vcprTracker.columns.${column}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="block divide-y divide-border @2xl:table-row-group">
          {rows.map((row) => (
            <tr
              key={row.id}
              role="row"
              className={cn(
                "grid gap-y-1 py-2 @2xl:table-row @2xl:first:border-t @2xl:first:border-border",
                onPick && "grid-cols-[2.75rem_minmax(0,1fr)]",
              )}
            >
              {onPick && (
                <td role="cell" className="@2xl:py-2 @2xl:align-top">
                  <label className="flex size-11 items-center justify-center">
                    <input
                      type="checkbox"
                      checked={picked.includes(row.id)}
                      onChange={() => onPick(row.id)}
                      className="size-5 accent-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    />
                    <span className="sr-only">{t("vcprTracker.selectOne", { pet: row.name })}</span>
                  </label>
                </td>
              )}
              <th role="rowheader" scope="row" className="min-w-0 px-2 @4xl:px-3 font-normal wrap-break-word @2xl:py-2 @2xl:align-top">
                <span className="flex flex-wrap items-center gap-x-2">
                  <Link
                    href={`/clinic/patients/${row.id}`}
                    className="inline-flex min-h-11 items-center rounded-sm text-base font-medium wrap-anywhere text-primary underline-offset-4 outline-none hover:text-primary-hover hover:underline focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
                  >
                    {row.name}
                  </Link>
                  {row.deceasedOn && <StatusBadge tone="neutral">{t("patients.deceased")}</StatusBadge>}
                </span>
                <span className="block text-muted-foreground">
                  {t("patients.petDetails", { species: t(`species.${row.species}`), breed: row.breed })}
                </span>
                <span className="block text-muted-foreground">{row.owner.fullName}</span>
              </th>
              <Cell isIndented={!!onPick} label={t("vcprTracker.columns.inPerson")} className="whitespace-nowrap">
                {day(row.inPersonOn) ?? t("vcprTracker.never")}
              </Cell>
              <Cell isIndented={!!onPick} label={t("vcprTracker.columns.video")} className="whitespace-nowrap">
                {day(row.videoOn) ?? t("vcprTracker.never")}
              </Cell>
              <Cell isIndented={!!onPick} label={t("vcprTracker.columns.rule")}>
                <span className="block">{t(`regions.${row.region}`)}</span>
                <span className="block text-muted-foreground">
                  {row.validity
                    ? t("vcprTracker.ruleText", { inPerson: row.validity.inPersonMonths, video: row.validity.videoMonths })
                    : t("vcprTracker.noRule")}
                </span>
              </Cell>
              <Cell isIndented={!!onPick} label={t("vcprTracker.columns.validUntil")} className="whitespace-nowrap">
                {day(row.validUntil) ?? t("vcprTracker.noDate")}
              </Cell>
              <Cell isIndented={!!onPick} label={t("vcprTracker.columns.status")}>
                <StatusBadge tone={VCPR_TONE[row.status]}>{t(`status.vcpr.${row.status}`)}</StatusBadge>
                {row.remindedOn && (
                  <span className="mt-1 block text-muted-foreground">
                    {t("vcprTracker.reminded", { date: day(row.remindedOn) ?? "" })}
                  </span>
                )}
              </Cell>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Cell({
  label,
  isIndented,
  className,
  children,
}: {
  label: string;
  isIndented: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <td
      role="cell"
      className={cn(
        "grid min-w-0 grid-cols-[7rem_minmax(0,1fr)] gap-x-4 px-2 @4xl:px-3 tabular-nums @2xl:table-cell @2xl:pt-5 @2xl:pb-2 @2xl:align-top",
        isIndented && "col-start-2",
        className,
      )}
    >
      {/* The column headings say this in the table. */}
      <span aria-hidden className="text-muted-foreground @2xl:hidden">
        {label}
      </span>
      <div className="min-w-0 wrap-break-word">{children}</div>
    </td>
  );
}
