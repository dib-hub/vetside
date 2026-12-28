import { FileTextIcon, TriangleAlertIcon } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { StateMessage } from "@/components/shared/state-message";
import type { RecordItem } from "@/lib/clinic/data";
import type { splitRecord } from "@/lib/clinic/patient-record";
import { cn } from "@/lib/utils";
import { RecordLedger } from "./record-ledger";

const UNCONFIRMED_ID = "not-confirmed";

type SplitRecord = ReturnType<typeof splitRecord>;

/** What a vet must know first. Takes confirmed items only, and says so when others are waiting. */
export async function KeyFacts({
  record: { allergies, medicines, unconfirmed },
  recordHref = "",
}: {
  record: SplitRecord;
  /** The patient's page, when this is shown on another one. */
  recordHref?: string;
}) {
  const t = await getTranslations("patients.clinical");
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-4">
      <Facts
        title={t("allergies")}
        items={allergies}
        emptyText={t("noAllergies")}
        unconfirmedCount={unconfirmed.filter(({ kind }) => kind === "allergy").length}
        recordHref={recordHref}
        isWarning={allergies.length > 0}
      />
      <Facts
        title={t("medicines")}
        items={medicines}
        emptyText={t("noMedicines")}
        unconfirmedCount={unconfirmed.filter(({ kind }) => kind === "medicine").length}
        recordHref={recordHref}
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
          <RecordLedger items={unconfirmed} />
        </section>
      )}

      <section aria-labelledby="timeline-title">
        <h2 id="timeline-title" className="mb-2 font-display text-xl">
          {t("clinical.timeline")}
        </h2>
        {timeline.length > 0 ? (
          <RecordLedger items={timeline} />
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
  recordHref,
  isWarning,
}: {
  title: string;
  items: RecordItem[];
  emptyText: string;
  unconfirmedCount: number;
  recordHref: string;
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
          <Link
            href={`${recordHref}#${UNCONFIRMED_ID}`}
            className="-mx-2 -mb-2 inline-flex min-h-11 items-center rounded-sm px-2 font-medium underline underline-offset-4 outline-none hover:no-underline focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
          >
            {t("seeUnconfirmed", { count: unconfirmedCount })}
          </Link>
        </p>
      )}
    </section>
  );
}
