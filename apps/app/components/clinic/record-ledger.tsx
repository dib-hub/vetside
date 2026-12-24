import { useFormatter, useTranslations } from "next-intl";
import { StatusBadge } from "@/components/shared/status-badge";
import type { RecordItem } from "@/lib/clinic/data";

/** Entries of a medical record with their source. Takes the shape its container has room for. */
export function RecordLedger({ items }: { items: RecordItem[] }) {
  const t = useTranslations("patients");
  const format = useFormatter();
  const day = (date: string) => format.dateTime(new Date(date), { dateStyle: "medium", timeZone: "UTC" });
  return (
    <ol className="@container divide-y divide-border border-y border-border text-sm">
      {items.map(({ id, kind, date, name, detail, source, confirmedOn, file }) => (
        <li key={id} className="grid gap-x-6 gap-y-1 py-3 @2xl:grid-cols-[7rem_minmax(0,1fr)_13rem]">
          <time dateTime={date} className="font-mono text-muted-foreground">
            {day(date)}
          </time>
          <div className="min-w-0 wrap-break-word">
            <p className="text-muted-foreground">{t(`kinds.${kind}`)}</p>
            <p className="font-medium tabular-nums">{name}</p>
            {detail && <p className="tabular-nums">{detail}</p>}
          </div>
          <div className="min-w-0 wrap-break-word">
            <p>{t(`clinical.source.${source}`)}</p>
            {file && (
              <p className="text-muted-foreground">
                {/* shortcut: names the page only, link to a short-lived address of the file when storage exists. */}
                <span className="block">{t("clinical.file", { name: file.name, page: file.page })}</span>
                <q className="block before:content-none after:content-none">{t("clinical.quote", { quote: file.quote })}</q>
              </p>
            )}
            {confirmedOn && <p className="text-muted-foreground">{t("clinical.confirmed", { date: day(confirmedOn) })}</p>}
            {source !== "clinic" && !confirmedOn && (
              <StatusBadge tone="attention">{t("clinical.unconfirmed")}</StatusBadge>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
