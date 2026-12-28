import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { cn } from "cn";
import { LinkButton } from "@/components/shared/link-button";
import { PetPicture } from "@/components/shared/pet-picture";
import { Status } from "@/components/shared/status";
import { bannerLink, textLink } from "@/components/shared/text-link";
import { ClinicTime, DateBlock, VisitTime, When } from "@/components/shared/time";
import type { VisitRow } from "@/lib/owner/queries";
import { dayKey, daysUntil } from "@repo/core/owner/logic";
import { canPay, visitStatus } from "./agenda";
import { Countdown, JoinButton } from "./visit-actions";

/** The visit that matters now, with the one thing to do about it. Dark only on the day itself. */
export function NextVisit({ visit: v, now, tz }: { visit: VisitRow; now: number; tz: string }) {
  const t = useTranslations("owner.visits");
  const today = daysUntil(v.starts_at, now, tz) <= 0;
  const quiet = today ? "text-inverse-foreground/80" : "text-muted-foreground";
  return (
    <section aria-label={t("next")} className={cn("grid gap-x-12 gap-y-8 rounded-3xl p-6 md:p-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-end", today ? "bg-inverse text-inverse-foreground" : "bg-card")}>
      <div className="grid justify-items-start gap-2">
        <h2 className={cn("font-sans", quiet)}>{t("next")}</h2>
        <Countdown startsAt={v.starts_at} serverNow={now} />
        <div className="font-display text-xl md:text-[1.75rem] md:leading-9"><VisitTime at={v.starts_at} tz={tz} clinicTz={v.clinic.timezone} /></div>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          {canPay(v) ? <LinkButton href={`/app/visits/${v.id}`}>{t(visitStatus(v) === "card_needed" ? "save_card" : "pay")}</LinkButton> : today && !v.pet.deceased_at && <JoinButton visit={v} serverNow={now} />}
          <Link href={`/app/visits/${v.id}`} className={today ? bannerLink : textLink}>{t("details")}<span className="sr-only"> {t("row", { service: v.service_name, pet: v.pet_name })}</span></Link>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <PetPicture pet={v.pet} className="size-16 rounded-2xl" />
        <div className="min-w-0">
          <p className="text-lg leading-6 font-semibold wrap-anywhere">{t("row", { service: v.service_name, pet: v.pet_name })}</p>
          <p>{v.vet_name}</p>
          <p className={quiet}>{v.clinic.name}</p>
          {!today && v.status !== "booked" && <Status value={visitStatus(v)} />}
        </div>
      </div>
    </section>
  );
}

const card = "group flex items-center gap-4 rounded-2xl px-4 py-4 md:px-6";

/** Visits under the day they are on, so a day with three visits is named once. */
export function ComingUp({ visits, now, tz }: { visits: VisitRow[]; now: number; tz: string }) {
  const t = useTranslations("owner.visits");
  const f = useFormatter();
  const days = Map.groupBy(visits, (v) => dayKey(v.starts_at, tz));
  return (
    <ol className="grid grid-cols-[minmax(0,1fr)] gap-6">
      {[...days].map(([day, list]) => {
        const away = Math.max(0, daysUntil(list[0].starts_at, now, tz));
        return (
          <li key={day} className="grid grid-cols-[4rem_minmax(0,1fr)] items-start gap-x-4 md:grid-cols-[6rem_minmax(0,1fr)]">
            <div className="pt-3">
              <DateBlock at={list[0].starts_at} tz={tz} now={now} />
              <p className="text-sm text-muted-foreground">{away < 2 ? t(away ? "tomorrow" : "today") : f.dateTime(new Date(list[0].starts_at), { weekday: "short", timeZone: tz })}</p>
            </div>
            <ul className="grid gap-2">
              {list.map((v) => (
                <li key={v.id}>
                  <Link href={`/app/visits/${v.id}`} className={`${card} bg-card transition-transform duration-200 ease-out hover:-translate-y-0.5 active:bg-muted`}>
                    <PetPicture pet={v.pet} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg leading-6 font-semibold wrap-anywhere">{t("row", { service: v.service_name, pet: v.pet_name })}</span>
                      <span className="block"><When at={v.starts_at} tz={tz} as="zoned" /></span>
                      <span className="block text-muted-foreground"><ClinicTime at={v.starts_at} tz={tz} clinicTz={v.clinic.timezone} />{t("with", { vet: v.vet_name, clinic: v.clinic.name })}</span>
                      {/* "Booked" goes without saying here. Only what needs something is marked. */}
                      {v.status !== "booked" && <Status value={visitStatus(v)} />}
                    </span>
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

/** What was, smaller: the date, how it ended, and what the vet found. */
export function PastVisits({ visits, tz }: { visits: VisitRow[]; tz: string }) {
  const t = useTranslations("owner.visits");
  return (
    <ul className="-mx-4 grid grid-cols-[minmax(0,1fr)] md:-mx-6">
      {visits.map((v) => (
        <li key={v.id} className="mx-4 border-b md:mx-6">
          <Link href={`/app/visits/${v.id}`} className={`${card} -mx-4 hover:bg-muted active:bg-muted md:-mx-6`}>
            <PetPicture pet={v.pet} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold wrap-anywhere">{t("row", { service: v.service_name, pet: v.pet_name })}</span>
              <span className="block text-sm text-muted-foreground"><When at={v.starts_at} tz={tz} />, {v.vet_name}</span>
              {v.summary && <span className="mt-1 line-clamp-2 text-sm">{v.summary.headline}</span>}
              <Status value={visitStatus(v)} />
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
