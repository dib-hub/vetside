import { FileTextIcon, TriangleAlertIcon } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { StateMessage } from "@/components/shared/state-message";
import { StatusBadge } from "@/components/shared/status-badge";
import type { RecordItem } from "@/lib/clinic/data";
import type { splitRecord } from "@/lib/clinic/patient-record";
import { cn } from "@/lib/utils";

const UNCONFIRMED_ID = "not-confirmed";

type SplitRecord = ReturnType<typeof splitRecord>;

/** What a vet must know first. Takes confirmed items only, and says so when others are waiting. */
export async function KeyFacts({ record: { allergies, medicines, unconfirmed } }: { record: SplitRecord }) {
  const t = await getTranslations("patients.clinical");
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Facts
        title={t("allergies")}
        items={allergies}
        emptyText={t("noAllergies")}
        unconfirmedCount={unconfirmed.filter(({ kind }) => kind === "allergy").length}
        isWarning={allergies.length > 0}
      />
      <Facts
        title={t("medicines")}
        items={medicines}
        emptyText={t("noMedicines")}
        unconfirmedCount={unconfirmed.filter(({ kind }) => kind === "medicine").length}
      />
    </div>
  );
}

export async function MedicalRecord({ record: { timeline, unconfirmed } }: { record: SplitRecord }) {
  const t = await getTranslations("patients");
  return (
    <div className="flex min-w-0 flex-col gap-8">
      {unconfirmed.length > 0 && (
        <section
          id={UNCONFIRMED_ID}
          aria-labelledby="unconfirmed-title"
          className="flex scroll-mt-4 flex-col gap-3 rounded-lg border border-dashed border-input p-4 md:p-6"
        >
          <h2 id="unconfirmed-title" className="font-display text-xl">
            {t("clinical.unconfirmedTitle")}
          </h2>
          <p className="max-w-prose text-sm text-muted-foreground">{t("clinical.unconfirmedAbout")}</p>
          <Ledger items={unconfirmed} />
        </section>
      )}

      <section aria-labelledby="timeline-title">
        <h2 id="timeline-title" className="mb-2 font-display text-xl">
          {t("clinical.timeline")}
        </h2>
        {timeline.length > 0 ? (
          <Ledger items={timeline} />
        ) : (
          <StateMessage
            icon={FileTextIcon}
            heading="h3"
            title={t("clinical.emptyTitle")}
            body={t("clinical.emptyBody")}
          />
        )}
      </section>
    </div>
  );
}

async function Facts({
  title,
  items,
  emptyText,
  unconfirmedCount,
  isWarning,
}: {
  title: string;
  items: RecordItem[];
  emptyText: string;
  unconfirmedCount: number;
  isWarning?: boolean;
}) {
  const [t, format] = await Promise.all([getTranslations("patients.clinical"), getFormatter()]);
  return (
    <section
      aria-label={title}
      className={cn(
        "flex flex-col gap-2 rounded-lg border p-4 text-sm",
        isWarning ? "border-warning-foreground bg-warning text-warning-foreground" : "border-border bg-card text-card-foreground",
      )}
    >
      <h2 className="flex items-center gap-2 font-semibold">
        {isWarning && <TriangleAlertIcon aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />}
        {title}
      </h2>
      {items.length === 0 ? (
        <p>{unconfirmedCount > 0 ? t("noneConfirmed") : emptyText}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map(({ id, name, detail, endsOn }) => (
            <li key={id} className="tabular-nums">
              <span className="font-medium">{name}</span>
              {endsOn && (
                <>
                  {" "}
                  {t("until", { date: format.dateTime(new Date(endsOn), { dateStyle: "medium", timeZone: "UTC" }) })}
                </>
              )}
              {detail && <span className="block">{detail}</span>}
            </li>
          ))}
        </ul>
      )}
      {unconfirmedCount > 0 && (
        <p>
          <a
            href={`#${UNCONFIRMED_ID}`}
            className="-mx-2 -mb-2 inline-flex min-h-11 items-center rounded-sm px-2 font-medium underline underline-offset-4 outline-none hover:no-underline focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
          >
            {t("seeUnconfirmed", { count: unconfirmedCount })}
          </a>
        </p>
      )}
    </section>
  );
}

async function Ledger({ items }: { items: RecordItem[] }) {
  const [t, format] = await Promise.all([getTranslations("patients"), getFormatter()]);
  const day = (date: string) => format.dateTime(new Date(date), { dateStyle: "medium", timeZone: "UTC" });
  return (
    <ol className="divide-y divide-border border-y border-border text-sm">
      {items.map(({ id, kind, date, name, detail, source, confirmedOn, file }) => (
        <li key={id} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[7rem_minmax(0,1fr)_13rem]">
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
