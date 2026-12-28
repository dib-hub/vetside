"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "cn";
import { ChevronLeft, ChevronRight, Clock, Video } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Mark } from "@/components/shared/mark";
import { Money } from "@/components/shared/money";
import { Button } from "@/components/shared/button";
import { LinkButton } from "@/components/shared/link-button";
import { PetPicture } from "@/components/shared/pet-picture";
import { bannerLink, textLink } from "@/components/shared/text-link";
import { ClinicTime, When } from "@/components/shared/time";
import { useNow } from "@/components/shared/use-now";
import type { PetLook, VisitRow } from "@/lib/owner/queries";
import { canJoin, leadVisit, MINUTE } from "@repo/core/owner/logic";
import Link from "next/link";
import { canPay } from "./agenda";
import { NoticeLink } from "./notifications";

/** Names from the data, such as "Video visit", in the middle of a sentence. */
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** A visit of a pet that has died stays in the list until it is cancelled, but nobody joins it. */
const joinable = (v: VisitRow, now: number) => !v.pet.deceased_at && canJoin(v, now);

type Notice = { id: string; href: string; text: string };

type Day = { key: string; visits: VisitRow[] };

/** The coming weeks, one at a time: arrows, a sideways swipe or a sideways scroll move between them. */
export function Week({ weeks, ...props }: { weeks: Day[][]; serverNow: number; tz: string; notice: Notice | null; pet: PetLook }) {
  const t = useTranslations("owner.week");
  const f = useFormatter();
  const [at, setAt] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const days = weeks[at] ?? weeks[0];
  const move = (by: number) => setAt((now) => Math.min(weeks.length - 1, Math.max(0, now + by)));
  const last = weeks.length - 1;

  // Not a React handler, because only this kind can stop the browser from going back a page on a sideways scroll.
  useEffect(() => {
    const box = strip.current;
    let quiet = 0;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (Math.abs(e.deltaX) < 20 || e.timeStamp < quiet) return;
      quiet = e.timeStamp + 700; // one move of the fingers sends many events
      setAt((now) => Math.min(last, Math.max(0, now + Math.sign(e.deltaX))));
    };
    box?.addEventListener("wheel", wheel, { passive: false });
    return () => box?.removeEventListener("wheel", wheel);
  }, [last]);

  if (!days) return null;
  // Not dateTimeRange: Node and the browser put different spaces around its dash.
  const day = (d: Day) => f.dateTime(new Date(d.key), { month: "short", day: "numeric", timeZone: "UTC" });
  const range = t("range", { from: day(days[0]), to: day(days[6]) });
  const arrow = "size-11 px-0";
  return (
    <section aria-label={t("calendar")} className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 aria-live="polite" className="flex flex-wrap items-baseline gap-x-3 font-display text-[1.75rem] leading-9">
          {at < 2 ? t(at ? "next_week" : "this_week") : t("in_weeks", { count: at })}{" "}
          <span className="font-sans text-base text-muted-foreground">{range}</span>
        </h2>
        <div className="flex items-center gap-2 max-sm:w-full">
          <Button variant="outline" className={arrow} disabled={at === 0} onClick={() => move(-1)}><ChevronLeft aria-hidden strokeWidth={1.5} /><span className="sr-only">{t("week_before")}</span></Button>
          <Button variant="outline" className={arrow} disabled={at === last} onClick={() => move(1)}><ChevronRight aria-hidden strokeWidth={1.5} /><span className="sr-only">{t("week_after")}</span></Button>
          {/* After the arrows on a phone, so they stay under the thumb. */}
          {at > 0 && <Button variant="ghost" className="sm:order-first" onClick={() => setAt(0)}>{t("back_to_today")}</Button>}
        </div>
      </div>
      <div
        ref={strip}
        onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={(e) => {
          if (!touch.current) return;
          const [x, y] = [e.changedTouches[0].clientX - touch.current.x, e.changedTouches[0].clientY - touch.current.y];
          if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) move(x < 0 ? 1 : -1);
        }}
      >
        <Strip key={at} days={days} current={at === 0} {...props} />
      </div>
    </section>
  );
}

/** Seven days side by side. Today is wide open, days with a visit are open, empty days are folded until pressed. */
function Strip({ days, current, serverNow, tz, notice, pet }: { days: Day[]; current: boolean; serverNow: number; tz: string; notice: Notice | null; pet: PetLook }) {
  const f = useFormatter();
  const [unfolded, setUnfolded] = useState<string | null>(null);
  const first = current ? days[0] : undefined;
  const later = current ? days.slice(1) : days;
  const busy = later.filter((d) => d.visits.length);
  const crowded = busy.length > 3;
  const photo = Boolean((first?.visits[0]?.pet ?? pet).photo_path);
  // Sooner is wider. Many busy days share the room, so none becomes too narrow to read.
  const width = (d: Day) => (d === first ? (crowded || !photo ? "5fr" : "7.8fr") : d.visits.length ? (d === busy[0] ? "3.4fr" : "2.7fr") : d.key === unfolded ? "2.2fr" : "minmax(3rem,.5fr)");
  const name = (key: string, weekday: "short" | "long") => f.dateTime(new Date(key), { weekday, timeZone: "UTC" });
  const number = (key: string) => f.dateTime(new Date(key), { day: "numeric", timeZone: "UTC" });

  return (
    <div style={{ "--days": days.map(width).join(" ") } as CSSProperties} className={cn("grid overflow-hidden rounded-3xl bg-muted transition-opacity duration-200 ease-out xl:grid-cols-(--days) starting:opacity-0", current || busy.length ? "xl:min-h-142" : "xl:min-h-48")}>
      {first && <Today visits={first.visits} serverNow={serverNow} tz={tz} notice={notice} pet={pet} photo={photo && busy.length < 3} />}
      {later.map((d) =>
        d.visits.length ? (
          <section key={d.key} className="flex min-w-0 flex-col border-t bg-card xl:border-t-0 xl:border-l">
            <div className={cn("grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 p-6 xl:block xl:pt-8", crowded && "xl:px-4")}>
              <h3 className="font-sans">
                <span className="block text-muted-foreground">{name(d.key, "short")} </span>
                <span className={cn("mt-1 block font-display text-4xl leading-10 lining-nums xl:mt-2 xl:leading-18", d === busy[0] && "text-5xl leading-12")}>{number(d.key)}</span>
              </h3>
              <div className="grid gap-8 xl:mt-6">{d.visits.map((v) => <DayVisit key={v.id} visit={v} tz={tz} near={d === busy[0]} crowded={crowded} serverNow={serverNow} />)}</div>
            </div>
            {d.visits.filter(canPay).map((v) => <PayFoot key={v.id} visit={v} named={d.visits.length > 1} />)}
          </section>
        ) : (
          <FoldedDay key={d.key} short={name(d.key, "short")} number={number(d.key)} open={d.key === unfolded} onPress={() => setUnfolded(d.key === unfolded ? null : d.key)} />
        ),
      )}
    </div>
  );
}

function Today({ visits, serverNow, tz, notice, pet, photo }: { visits: VisitRow[]; serverNow: number; tz: string; notice: Notice | null; pet: PetLook; photo: boolean }) {
  const t = useTranslations("owner.week");
  const f = useFormatter();
  const now = useNow(serverNow, 5000);
  const visit = leadVisit(visits, now);
  const others = visits.filter((v) => v !== visit);
  const date = t("today", { date: f.dateTime(new Date(serverNow), { weekday: "long", month: "long", day: "numeric", timeZone: tz }) });
  const minutes = visit ? Math.ceil((Date.parse(visit.starts_at) - now) / MINUTE) : 0;
  const soon = visit && minutes < 60;
  const big = !visit ? t("free") : !soon ? <When at={visit.starts_at} tz={tz} as="zoned" /> : minutes > 0 ? t("in_minutes", { count: minutes }) : t("now");
  return (
    <section className={cn("grid", photo && "xl:grid-cols-[minmax(0,1fr)_minmax(0,16.5rem)]", visit && "text-inverse-foreground")}>
      <div className="flex min-w-0 flex-col">
        <div className={cn("flex flex-1 flex-col items-start p-6 pb-0 xl:pt-8 xl:pr-8 xl:pl-12", visit ? "bg-inverse" : "bg-card")}>
          <h2 className={cn("font-sans", visit ? "text-inverse-foreground/80" : "text-muted-foreground")}>{date}</h2>
          <p className="mt-1 font-display text-5xl leading-14 tracking-[-0.02em] lining-nums xl:mt-2 xl:text-[4rem] xl:leading-18">{big}</p>
          {visit ? (
            <>
              {soon && <p className="font-display text-xl text-inverse-foreground/80 xl:text-[1.75rem] xl:leading-9"><When at={visit.starts_at} tz={tz} as="zoned" /></p>}
              <p className="text-inverse-foreground/80"><ClinicTime at={visit.starts_at} tz={tz} clinicTz={visit.clinic.timezone} /></p>
              <h3 className="mt-4 max-w-80 font-display text-xl text-balance xl:mt-8 xl:text-[1.75rem] xl:leading-9">{t("visit", { pet: visit.pet_name, service: lower(visit.service_name), vet: visit.vet_name })}</h3>
              <p className="text-inverse-foreground/80">{visit.clinic.name}</p>
                <div className="my-6 flex w-full flex-wrap items-center gap-x-6 gap-y-2 xl:my-8">
                {joinable(visit, now) && <LinkButton variant="light" href={`/app/visits/${visit.id}/room`} className="max-md:w-full"><Video aria-hidden strokeWidth={1.5} />{t("join")}</LinkButton>}
                <Link href={`/app/visits/${visit.id}`} className={bannerLink}>{t("see_visit")}</Link>
              </div>
              {others.map((v) => <p key={v.id} className="mb-6"><Link href={`/app/visits/${v.id}`} className={bannerLink}><When at={v.starts_at} tz={tz} as="zoned" />&nbsp;{t("visit", { pet: v.pet_name, service: lower(v.service_name), vet: v.vet_name })}</Link><ClinicTime at={v.starts_at} tz={tz} clinicTz={v.clinic.timezone} />{joinable(v, now) && <LinkButton variant="inverse" href={`/app/visits/${v.id}/room`} className="mt-2">{t("join")}</LinkButton>}</p>)}
            </>
          ) : (
            <>
              <p className="mt-2 text-lg text-muted-foreground">{t("free_note")}</p>
              <LinkButton variant="outline" href="/app/book" className="my-8">{t("book")}</LinkButton>
            </>
          )}
          {notice && (
            <div className={cn("mt-auto grid w-full grid-cols-[3rem_minmax(0,1fr)] items-center gap-x-4 border-t py-6 md:grid-cols-[3rem_minmax(0,1fr)_auto]", visit && "border-primary")}>
              <Mark className={cn("size-12", visit ? "text-highlight" : "text-primary")} />
              <p>{notice.text}</p>
              <NoticeLink id={notice.id} href={notice.href} className={cn(bannerLink, "max-md:col-start-2")}>{t("read")}</NoticeLink>
            </div>
          )}
        </div>
        {visits.filter(canPay).map((v) => <PayFoot key={v.id} visit={v} named={visits.length > 1} />)}
      </div>
      {photo && <PetPicture big pet={visit?.pet ?? pet} className="rounded-none max-xl:order-first max-xl:h-36" />}
    </section>
  );
}

function DayVisit({ visit: v, tz, near, crowded, serverNow }: { visit: VisitRow; tz: string; near: boolean; crowded: boolean; serverNow: number }) {
  const t = useTranslations("owner.week");
  // A visit just after midnight can be joined the evening before.
  const open = joinable(v, useNow(serverNow, 5000));
  return (
    <div className="min-w-0">
      <p className={cn("font-display text-xl", near && "text-[1.75rem] leading-9")}><When at={v.starts_at} tz={tz} as="zoned" /></p>
      <p className="text-muted-foreground"><ClinicTime at={v.starts_at} tz={tz} clinicTz={v.clinic.timezone} /></p>
      <p className={cn("mt-4 mb-3 flex items-center gap-3 text-lg leading-6 font-semibold xl:mt-6", crowded && "xl:flex-col xl:items-start")}><PetPicture pet={v.pet} /><span className="min-w-0 wrap-anywhere">{t("pet_service", { pet: v.pet_name, service: lower(v.service_name) })}</span></p>
      <p>{v.vet_name}</p>
      <p className="text-muted-foreground">{v.clinic.name}</p>
      {open && <LinkButton variant="outline" href={`/app/visits/${v.id}/room`} className="my-2">{t("join")}</LinkButton>}
      <Link href={`/app/visits/${v.id}`} className={textLink}>{t("see_visit")}<span className="sr-only"> {t("pet_service", { pet: v.pet_name, service: lower(v.service_name) })}</span></Link>
    </div>
  );
}

/** `named` says whose visit it is, when the day has more than one. */
function PayFoot({ visit: v, named }: { visit: VisitRow; named: boolean }) {
  const t = useTranslations("owner.week");
  const cardOnly = v.clinic.collect_at === "after_visit";
  return (
    <div className="mt-auto flex min-h-26 flex-wrap items-center justify-between gap-3 bg-warning px-6 py-4 text-foreground">
      <p>
        {named && <span className="block font-semibold">{v.pet_name}</span>}
        {!cardOnly && <span className="block font-display text-[1.75rem] leading-8"><Money cents={v.price_cents} currency={v.currency} /></span>}
        <span className="flex items-center gap-1 text-sm font-semibold text-warning-foreground"><Clock aria-hidden className="size-4" strokeWidth={1.5} />{t(cardOnly ? "card_needed" : "payment_due")}</span>
      </p>
      <LinkButton variant="outline" href={`/app/visits/${v.id}`}>{t(cardOnly ? "save_card" : "pay")}<span className="sr-only"> {t("pet_service", { pet: v.pet_name, service: lower(v.service_name) })}</span></LinkButton>
    </div>
  );
}

function FoldedDay({ short, number, open, onPress }: { short: string; number: string; open: boolean; onPress: () => void }): ReactNode {
  const t = useTranslations("owner.week");
  return (
    <section className={cn("flex flex-col border-t xl:border-t-0 xl:border-l", open && "bg-card")}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onPress}
        className={cn("flex min-h-12 items-center gap-4 px-6 text-muted-foreground hover:bg-border focus-visible:-outline-offset-4 active:bg-border xl:flex-col xl:gap-0 xl:px-0 xl:pt-8", open ? "xl:items-start xl:px-6" : "xl:flex-1")}
      >
        <span className="text-sm max-xl:order-2 xl:leading-6">{short} </span>
        <span className={cn("font-display text-xl lining-nums max-xl:w-18 max-xl:text-left xl:mt-2 xl:leading-18", open && "text-foreground xl:text-4xl xl:leading-18")}>{number}</span>
        <span className="sr-only"> {t("nothing")}</span>
      </button>
      {open && (
        <div className="px-6 pb-4 transition-opacity duration-200 ease-out max-xl:pl-28 xl:pt-6 starting:opacity-0">
          <p>{t("nothing")}</p>
          <Link href="/app/book" className={textLink}>{t("book")}</Link>
        </div>
      )}
    </section>
  );
}
