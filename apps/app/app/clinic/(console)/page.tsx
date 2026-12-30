import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { StaffOnly } from "@/components/clinic/staff-only";
import { TodayBoard } from "@/components/clinic/today-board";
import { TodayCounters } from "@/components/clinic/today-counters";
import { Skeleton } from "@/components/ui/skeleton";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { BOARD_COLUMNS } from "@/lib/clinic/board";
import {
  getClinic,
  getFollowUps,
  getReportData,
  getThreads,
  getTodayVisits,
  getVisits,
  getVets,
} from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { unreadIn } from "@/lib/clinic/messages";
import { buildReport, presetRange, type Share } from "@/lib/clinic/reports";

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
  const [t, format, viewer, clinic, vets, visits, followUps, threads] = await Promise.all([
    getTranslations(),
    getFormatter(),
    getStaff(),
    getClinic(),
    getVets(),
    getTodayVisits(),
    getFollowUps(),
    getThreads(),
  ]);
  const followUpVisits = await getVisits({ ids: followUps.map(({ visitId }) => visitId) });

  const today = dateInZone(clinic.now, clinic.timezone);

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

      <KeyNumbers today={today} currency={clinic.settings.currency} hasFollowUps={can(viewer, "follow-ups.view")} />

      <TodayCounters
        visits={visits}
        followUps={can(viewer, "follow-ups.view") ? followUps : undefined}
        followUpVisits={followUpVisits}
        threads={can(viewer, "messages.view") ? threads.filter((thread) => unreadIn(thread) > 0) : []}
        today={today}
        canApproveIntake={can(viewer, "intake.approve")}
        canApproveSummaries={can(viewer, "owner_summaries.approve")}
      />

      <TodayBoard
        visits={visits}
        vets={vets}
        clinic={{ now: clinic.now, timezone: clinic.timezone, locations: clinic.locations, settings: clinic.settings }}
        canCheckIn={can(viewer, "visits.check_in")}
        canNoShow={can(viewer, "visits.no_show")}
      />
    </div>
  );
}

/** The numbers of the reports, for the last 30 days. */
async function KeyNumbers({ today, currency, hasFollowUps }: { today: string; currency: string; hasFollowUps: boolean }) {
  const [t, tReports, format, data] = await Promise.all([
    getTranslations("today.metrics"),
    getTranslations("reports.tiles"),
    getFormatter(),
    getReportData(),
  ]);
  const report = buildReport(data, presetRange("30d", today));
  const month = buildReport(data, presetRange("month", today));
  // A clinic without a single visit has no rates yet.
  const percent = ({ part, whole }: Share) =>
    whole > 0 ? format.number(part / whole, { style: "percent" }) : tReports("noData");
  const tiles = [
    ...(hasFollowUps
      ? [
          {
            key: "careWonBack" as const,
            value: format.number(month.careWonBack.cents / 100, { style: "currency", currency, maximumFractionDigits: 0 }),
            period: t("careWonBackPeriod"),
          },
        ]
      : []),
    { key: "noShowRate", value: percent(report.noShow), period: t("lastThirtyDays") },
    { key: "videoCompletion", value: percent(report.videoCompletion), period: t("lastThirtyDays") },
    { key: "intakeApprovedAsDrafted", value: percent(report.intakesAsDrafted), period: t("lastThirtyDays") },
    { key: "reminderConversion", value: percent(report.reminders), period: t("lastThirtyDays") },
  ] as const;

  return (
    <section aria-label={t("title")}>
      <dl className="grid divide-y divide-inverse-foreground/20 rounded-lg bg-inverse text-inverse-foreground md:auto-cols-fr md:grid-flow-col md:divide-x md:divide-y-0">
        {tiles.map(({ key, value, period }) => (
          <div
            key={key}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 px-4 py-3 md:flex md:flex-col md:items-start md:py-4"
          >
            <dt className="text-sm md:order-2">{t(key)}</dt>
            <dd className="row-span-2 text-highlight font-display text-xl tabular-nums md:order-1 md:text-[1.75rem] md:leading-9">{value}</dd>
            <dd className="text-xs text-inverse-foreground/80 md:order-3">{period}</dd>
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
