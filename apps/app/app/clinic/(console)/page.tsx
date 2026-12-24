import type { Metadata } from "next";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { StaffOnly } from "@/components/clinic/staff-only";
import { TodayBoard } from "@/components/clinic/today-board";
import { Skeleton } from "@/components/ui/skeleton";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { BOARD_COLUMNS } from "@/lib/clinic/board";
import { getClinic, getServices, getTodayMetrics, getTodayVisits, getVets, type TodayMetrics } from "@/lib/clinic/data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("today") };
}

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <StaffOnly capability="today.view" screen="today">
        <Today />
      </StaffOnly>
    </Suspense>
  );
}

async function Today() {
  const [t, format, viewer, clinic, services, vets, visits, metrics] = await Promise.all([
    getTranslations(),
    getFormatter(),
    getStaff(),
    getClinic(),
    getServices(),
    getVets(),
    getTodayVisits(),
    getTodayMetrics(),
  ]);

  const counters = [
    {
      key: "intakes",
      count: visits.filter((v) => v.intakeStatus === "summary_ready" && ["booked", "checked_in"].includes(v.status)).length,
      href: "/clinic/intake",
      visible: can(viewer.role, "intake.approve"),
    },
    {
      key: "summaries",
      count: visits.filter((v) => v.ownerSummaryStatus === "draft").length,
      href: "#needs_approval",
      visible: can(viewer.role, "owner_summaries.approve"),
    },
    {
      key: "followUps",
      count: metrics.followUpsDueToday,
      href: "/clinic/follow-ups",
      visible: can(viewer.role, "follow-ups.view"),
    },
    {
      key: "messages",
      count: metrics.unreadMessages,
      href: "/clinic/messages",
      visible: can(viewer.role, "messages.view"),
    },
  ] as const;
  const openCounters = counters.filter((counter) => counter.visible && counter.count > 0);

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="font-display text-[1.75rem] leading-9">{t("console.screens.today")}</h1>
        <p className="text-muted-foreground">
          {format.dateTime(new Date(clinic.now), {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: clinic.timezone,
          })}
        </p>
      </header>

      <KeyNumbers metrics={metrics} />

      {openCounters.length > 0 && (
        <section aria-labelledby="counters-title" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 id="counters-title" className="w-full text-sm font-semibold sm:w-auto">
            {t("today.counters.title")}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {openCounters.map(({ key, count, href }) => (
              <li key={key}>
                <Link
                  href={href}
                  className="inline-flex min-h-11 items-center rounded-md border border-input bg-card px-3 text-sm text-card-foreground transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:border-ring"
                >
                  {t(`today.counters.${key}`, { count })}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <TodayBoard
        visits={visits}
        vets={vets}
        services={services}
        clinic={{ now: clinic.now, timezone: clinic.timezone, locations: clinic.locations, settings: clinic.settings }}
        canCheckIn={can(viewer.role, "visits.check_in")}
        canNoShow={can(viewer.role, "visits.no_show")}
      />
    </div>
  );
}

async function KeyNumbers({ metrics }: { metrics: TodayMetrics }) {
  const [t, format] = await Promise.all([getTranslations("today.metrics"), getFormatter()]);
  const percent = (value: number) => format.number(value, { style: "percent" });
  const { amountCents, currency } = metrics.careWonBack;
  const tiles = [
    {
      key: "careWonBack",
      value: format.number(amountCents / 100, { style: "currency", currency, maximumFractionDigits: 0 }),
      period: t("careWonBackPeriod"),
    },
    { key: "noShowRate", value: percent(metrics.noShowRate), period: t("lastThirtyDays") },
    { key: "videoCompletion", value: percent(metrics.videoCompletion), period: t("lastThirtyDays") },
    { key: "intakeApprovedAsDrafted", value: percent(metrics.intakeApprovedAsDrafted), period: t("lastThirtyDays") },
    { key: "reminderConversion", value: percent(metrics.reminderConversion), period: t("lastThirtyDays") },
  ] as const;

  return (
    <section aria-label={t("title")}>
      <dl className="grid divide-y divide-border rounded-lg border border-border bg-card text-card-foreground md:grid-cols-5 md:divide-x md:divide-y-0">
        {tiles.map(({ key, value, period }) => (
          <div
            key={key}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 px-4 py-3 md:flex md:flex-col md:items-start md:py-4"
          >
            <dt className="text-sm md:order-2">{t(key)}</dt>
            <dd className="row-span-2 text-xl font-medium tabular-nums md:order-1 md:text-[1.75rem] md:leading-9">{value}</dd>
            <dd className="text-xs text-muted-foreground md:order-3">{period}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

async function TodaySkeleton() {
  const t = await getTranslations("today");
  return (
    <div className="flex flex-col gap-8">
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <Skeleton className="h-15 w-56" />
      <Skeleton className="h-72 md:h-32" />
      <Skeleton className="h-11 w-full max-w-2xl" />
      <div className="grid gap-x-3 gap-y-8 md:grid-cols-2 xl:grid-cols-5">
        {BOARD_COLUMNS.map((column) => (
          <Skeleton key={column} className="h-80" />
        ))}
      </div>
    </div>
  );
}
