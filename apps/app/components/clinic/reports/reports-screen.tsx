import { ChevronRightIcon, SearchXIcon } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import { getStaffMembers, type ReportData } from "@/lib/clinic/data";
import { buildReport, type DateRange, type Preset, type Share, type VisitCounts, visitTotal } from "@/lib/clinic/reports";
import { SERVICE_MODES } from "@/lib/clinic/setup-schemas";
import { ScreenHeader } from "../screen-header";
import { BarList, ChartFigure, ColumnChart, Legend } from "./charts";
import { ExportButton } from "./export-button";
import { RangePicker } from "./range-picker";

// Video has the same colour as in the calendar. The two differ in lightness, and the legend names them.
const MODE_FILL = { video: "bg-primary", in_person: "bg-input" };
const METRICS = ["noShowRate", "videoCompletion", "intakeApprovedAsDrafted", "careWonBack", "reminderConversion"] as const;

export async function ReportsScreen({
  data,
  range,
  today,
  currency,
}: {
  data: ReportData;
  range: DateRange & { preset: Preset | null };
  today: string;
  currency: string;
}) {
  const [t, format, staff] = await Promise.all([getTranslations(), getFormatter(), getStaffMembers()]);
  const report = buildReport(data, range);
  const { careWonBack, lead, unit } = report;
  const total = visitTotal(report.visits);

  const longDay = (date: string) => format.dateTime(new Date(date), { dateStyle: "medium", timeZone: "UTC" });
  const shortDay = (date: string) =>
    format.dateTime(new Date(date), unit === "month" ? { month: "short", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" });
  const percent = ({ part, whole }: Share) =>
    whole > 0 ? format.number(part / whole, { style: "percent" }) : t("reports.tiles.noData");
  const money = format.number(careWonBack.cents / 100, { style: "currency", currency, maximumFractionDigits: 0 });

  const rates = {
    noShowRate: report.noShow,
    videoCompletion: report.videoCompletion,
    intakeApprovedAsDrafted: report.intakesAsDrafted,
    reminderConversion: report.reminders,
  };
  const legend = SERVICE_MODES.map((mode) => ({ key: mode, label: t(`visitMode.${mode}`), fill: MODE_FILL[mode] }));
  const parts = (counts: VisitCounts) => legend.map((item) => ({ ...item, value: counts[item.key] }));
  const cells = (counts: VisitCounts) => [...SERVICE_MODES.map((mode) => counts[mode]), visitTotal(counts)];
  const modeNames = [...legend.map(({ label }) => label), t("reports.total")];

  const periods = report.periods.map(({ from, to, counts }) => ({
    key: from,
    label: shortDay(from),
    name: from === to ? longDay(from) : t("reports.visits.span", { from: longDay(from), to: longDay(to) }),
    from,
    to,
    counts,
  }));
  const vets = report.vets.map(({ id, counts }) => ({
    key: id,
    name: staff.find((member) => member.id === id)?.fullName ?? t("auditLog.unknownPerson"),
    counts,
  }));
  const bins = lead.bins.map(({ from, to, count }) => ({
    key: String(from),
    label:
      to === 0
        ? t("reports.lead.sameDay")
        : to === Infinity
          ? t("reports.lead.from", { from })
          : t("reports.lead.between", { from, to }),
    count,
  }));

  const csvRow = (measure: string, group: string, value: string | number, from = range.from, to = range.to) => [
    measure,
    group,
    from,
    to,
    String(value),
  ];
  const csv = [
    [t("reports.csv.measure"), t("reports.csv.group"), t("reports.csv.from"), t("reports.csv.to"), t("reports.csv.value")],
    ...METRICS.filter((key) => key !== "careWonBack").map((key) => {
      const { part, whole } = rates[key];
      return csvRow(t(`today.metrics.${key}`), "", whole > 0 ? `${((part / whole) * 100).toFixed(1)}%` : "");
    }),
    csvRow(t("reports.csv.careWonBackAmount", { currency }), "", (careWonBack.cents / 100).toFixed(2)),
    csvRow(t("reports.csv.careWonBackCount"), "", careWonBack.count),
    csvRow(t("reports.csv.medianLead"), "", lead.medianDays ?? ""),
    ...parts(report.visits).map(({ label, value }) => csvRow(t("reports.csv.visitsByMode"), label, value)),
    ...periods.flatMap(({ counts, from, to }) =>
      parts(counts).map(({ label, value }) => csvRow(t("reports.csv.visitsByPeriod", { unit }), label, value, from, to)),
    ),
    ...vets.flatMap(({ name, counts }) =>
      parts(counts).map(({ label, value }) => csvRow(t("reports.csv.visitsByVet"), `${name}, ${label}`, value)),
    ),
    ...bins.map(({ label, count }) => csvRow(t("reports.csv.visitsByLead"), label, count)),
  ];

  return (
    <div className="flex flex-col gap-8">
      <ScreenHeader title={t("console.screens.reports")} about={t("reports.about")} />

      <div className="flex flex-col gap-4">
        <RangePicker
          range={range}
          preset={range.preset}
          firstDay={data.firstDay}
          today={today}
          error={t("reports.range.error", { first: longDay(data.firstDay), last: longDay(today) })}
        />
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p role="status" className="font-medium">
            {t("reports.range.shown", { from: longDay(range.from), to: longDay(range.to) })}
          </p>
          <ExportButton rows={csv} fileName={t("reports.csv.file", { from: range.from, to: range.to })} />
        </div>
      </div>

      <section aria-label={t("reports.tiles.title")}>
        <dl className="grid divide-y divide-inverse-foreground/20 rounded-lg bg-inverse text-inverse-foreground md:grid-cols-5 md:divide-x md:divide-y-0">
          {METRICS.map((key) => (
            <div
              key={key}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 px-4 py-3 md:flex md:flex-col md:items-start md:py-4"
            >
              <dt className="text-sm md:order-2">{t(`today.metrics.${key}`)}</dt>
              <dd className="row-span-2 text-highlight font-display text-xl tabular-nums md:order-1 md:text-[1.75rem] md:leading-9">
                {key === "careWonBack" ? money : percent(rates[key])}
              </dd>
              <dd className="text-xs text-inverse-foreground/80 tabular-nums md:order-3">
                {key === "careWonBack"
                  ? t("reports.tiles.careWonBack", { count: careWonBack.count })
                  : t(`reports.tiles.${key}`, rates[key])}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {total === 0 || lead.medianDays === null ? (
        <StateMessage icon={SearchXIcon} heading="h2" title={t("reports.empty.title")} body={t(data.visits.length > 0 ? "reports.empty.body" : "reports.empty.none")}>
          {data.visits.length > 0 && range.preset !== "30d" && (
            <Button asChild variant="outline">
              <Link href="/clinic/reports" replace scroll={false}>
                {t("reports.empty.action")}
              </Link>
            </Button>
          )}
        </StateMessage>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartFigure
            className="lg:col-span-2"
            title={t("reports.visits.title", { count: total, unit })}
            about={unit === "day" ? undefined : t(`reports.visits.${unit}s`)}
            tableLabel={t("reports.table")}
            head={[t("reports.visits.period", { unit }), ...modeNames]}
            rows={periods.map(({ name, counts }) => [name, ...cells(counts)])}
          >
            <Legend items={legend} />
            <ColumnChart
              axis={t("reports.visits.axis")}
              columns={periods.map(({ key, label, name, counts }) => ({ key, label, name, parts: parts(counts) }))}
            />
          </ChartFigure>
          <ChartFigure
            title={t("reports.vets.title")}
            tableLabel={t("reports.table")}
            head={[t("reports.vets.vet"), ...modeNames]}
            rows={vets.map(({ name, counts }) => [name, ...cells(counts)])}
          >
            <Legend items={legend} />
            <BarList bars={vets.map(({ key, name, counts }) => ({ key, name, parts: parts(counts) }))} />
          </ChartFigure>
          <ChartFigure
            title={t("reports.lead.title", { days: lead.medianDays })}
            tableLabel={t("reports.table")}
            head={[t("reports.lead.days"), t("reports.completedVisits")]}
            rows={bins.map(({ label, count }) => [label, count])}
          >
            <ColumnChart
              axis={t("reports.lead.axis")}
              columns={bins.map(({ key, label, count }) => ({
                key,
                label,
                name: label,
                parts: [{ key, label: t("reports.completedVisits"), fill: MODE_FILL.video, value: count }],
              }))}
            />
          </ChartFigure>
        </div>
      )}

      <details className="group border-t border-border pt-2">
        <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-sm px-2 text-sm font-medium transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground [&::-webkit-details-marker]:hidden">
          <ChevronRightIcon
            aria-hidden
            strokeWidth={1.5}
            className="size-5 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-open:rotate-90"
          />
          {t("reports.definitions.title")}
        </summary>
        <dl className="grid gap-x-8 gap-y-4 px-2 py-4 text-sm md:grid-cols-2">
          {METRICS.map((key) => (
            <div key={key}>
              <dt className="font-medium">{t(`today.metrics.${key}`)}</dt>
              <dd className="max-w-prose">{t(`reports.definitions.${key}`)}</dd>
            </div>
          ))}
          <div>
            <dt className="font-medium">{t("reports.definitions.lead")}</dt>
            <dd className="max-w-prose">{t("reports.definitions.leadAbout")}</dd>
          </div>
        </dl>
      </details>
    </div>
  );
}
