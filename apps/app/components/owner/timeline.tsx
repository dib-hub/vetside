"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { Choices } from "@/components/shared/choices";
import { textLink } from "@/components/shared/text-link";
import { Day, LedgerDate } from "@/components/shared/time";
import { StampMark } from "@/components/shared/mark";
import { ActionButton } from "@/components/shared/action-button";
import { setMedicineStopped } from "@/lib/actions/owner";
import type { TimelineEvent } from "@/lib/owner/types";
import { EditItem } from "./edit-item";

/** Ruled like a ledger. The stamp marks only what a person confirmed. */
export function Timeline({ events }: { events: TimelineEvent[] }) {
  const t = useTranslations("owner.timeline");
  const [type, setType] = useState<TimelineEvent["type"] | "all">("all");
  const types = [...new Set(events.map((e) => e.type))];
  const title = (e: TimelineEvent) => (e.type === "weight" ? t("weight") : e.title);
  const shown = events.filter((e) => type === "all" || e.type === type);
  return (
    <div className="grid gap-4">
      <Choices legend={t("filter")} hideLegend name="timeline-filter" value={type} onChange={setType} options={(["all", ...types] as const).map((v) => ({ value: v, label: t(v) }))} />
      <ol className="divide-y border-y">
        {shown.map((e) => (
          <li key={e.id} className="grid grid-cols-[6rem_minmax(0,1fr)_auto] gap-3 py-3 lg:grid-cols-[8rem_minmax(0,1fr)_1.5rem] lg:items-center">
            <LedgerDate><Day date={e.date} /></LedgerDate>
            <div className="lg:grid lg:min-h-11 lg:grid-cols-[minmax(0,1fr)_19rem_9rem] lg:items-center lg:gap-6">
              <div>
                <p className={cn("font-medium", !e.confirmed && "text-muted-foreground")}>{title(e)}</p>
                {e.detail && <p className="text-muted-foreground tabular-nums">{e.detail}</p>}
                <Stopped event={e} />
              </div>
              <p className="text-sm text-muted-foreground">
                {t(e.type)} · {t(`source_${e.source}`)} · {e.confirmed ? t("confirmed") : <span className="font-medium text-warning-foreground">{t("not_confirmed")}</span>}
              </p>
              <div className="flex flex-wrap items-center gap-x-4">
              {e.href && (e.type !== "visit" && e.confirmed
                ? <a href={e.href} target="_blank" rel="noreferrer" className={cn(textLink, "text-sm")}>{t("see_source")}<span className="sr-only"> {title(e)}</span></a>
                : <Link href={e.href} className={cn(textLink, "text-sm")}>{t(e.type === "visit" ? "see_visit" : "review")}<span className="sr-only"> {title(e)}</span></Link>)}
              {e.item && <EditItem item={e.item} />}
              </div>
            </div>
            {e.confirmed && <StampMark className="text-primary" />}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** A stopped medicine stays in the history. The button takes a slip back, also for what the clinic wrote down. */
function Stopped({ event: { item, title } }: { event: TimelineEvent }) {
  const t = useTranslations("owner.timeline");
  const day = item?.data.ended_on;
  if (!item || !day) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 text-muted-foreground">
      <span>{t.rich("stopped_on", { date: () => <Day key="d" date={day} /> })}</span>
      {item.confirmed && <ActionButton variant="link" size="flush" label={<>{t("still_given")}<span className="sr-only"> {title}</span></>} action={() => setMedicineStopped(item.id, false)} />}
    </div>
  );
}
