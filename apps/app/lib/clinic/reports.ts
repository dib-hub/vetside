import { z } from "zod";
import type { ReportData } from "./data";
import { addDays, daysBetween, weekdayOf } from "./dates";
import { SERVICE_MODES } from "./setup-schemas";

export const PRESETS = ["7d", "30d", "90d", "month"] as const;
export type Preset = (typeof PRESETS)[number];
/** Both days count. */
export type DateRange = { from: string; to: string };
type VisitRow = ReportData["visits"][number];
export type VisitCounts = Record<VisitRow["mode"], number>;
export type Share = { part: number; whole: number };
export type Report = ReturnType<typeof buildReport>;

const PRESET_DAYS = { "7d": 7, "30d": 30, "90d": 90 };
const LEAD_BINS = [
  { from: 0, to: 0 },
  { from: 1, to: 2 },
  { from: 3, to: 7 },
  { from: 8, to: 14 },
  { from: 15, to: Infinity },
];

export function presetRange(preset: Preset, today: string): DateRange {
  return { from: preset === "month" ? `${today.slice(0, 7)}-01` : addDays(today, 1 - PRESET_DAYS[preset]), to: today };
}

const rangeSchema = z.object({ from: z.iso.date(), to: z.iso.date() });

/** Reads two chosen days, or returns null when they are not a period between the first day and today. */
export function parseRange(input: unknown, firstDay: string, today: string): DateRange | null {
  const range = rangeSchema.safeParse(input);
  if (!range.success) return null;
  const { from, to } = range.data;
  return firstDay <= from && from <= to && to <= today ? range.data : null;
}

/** The period in the address. Anything unusable there shows the last 30 days. */
export function readRange(params: Record<string, unknown>, firstDay: string, today: string): DateRange & { preset: Preset | null } {
  const own = parseRange(params, firstDay, today);
  if (own) return { ...own, preset: null };
  const preset = PRESETS.find((name) => name === params.range) ?? "30d";
  const { from, to } = presetRange(preset, today);
  return { from: from < firstDay ? firstDay : from, to, preset };
}

const isIn = ({ date }: { date: string }, { from, to }: DateRange) => from <= date && date <= to;

function total<Row>(rows: Row[], value: (row: Row) => number): number {
  return rows.reduce((sum, row) => sum + value(row), 0);
}

function countByMode(rows: VisitRow[]): VisitCounts {
  const count = (mode: VisitRow["mode"]) => total(rows.filter((row) => row.mode === mode), ({ completed }) => completed);
  return { video: count("video"), in_person: count("in_person") };
}

export const visitTotal = (counts: VisitCounts) => total([...SERVICE_MODES], (mode) => counts[mode]);

/** Cuts a period into days, weeks or months, so a chart never gets more than about 14 columns. */
export function splitRange({ from, to }: DateRange): { unit: "day" | "week" | "month"; periods: DateRange[] } {
  const days = daysBetween(from, to) + 1;
  const unit = days <= 14 ? "day" : days <= 92 ? "week" : "month";
  const lastDayOf = {
    day: (date: string) => date,
    week: (date: string) => addDays(date, 6 - weekdayOf(date)),
    // The 28th plus 4 days is always in the next month.
    month: (date: string) => addDays(`${addDays(`${date.slice(0, 7)}-28`, 4).slice(0, 7)}-01`, -1),
  };
  const periods: DateRange[] = [];
  for (let start = from; start <= to; ) {
    const last = lastDayOf[unit](start);
    periods.push({ from: start, to: last < to ? last : to });
    start = addDays(last, 1);
  }
  return { unit, periods };
}

function median(numbers: number[]): number | null {
  if (numbers.length === 0) return null;
  const sorted = numbers.toSorted((a, b) => a - b);
  const middle = sorted.length / 2;
  return (sorted[Math.ceil(middle) - 1] + sorted[Math.floor(middle)]) / 2;
}

/** The metrics as the build spec defines them (page 3), over one period. */
export function buildReport(data: ReportData, range: DateRange) {
  const visits = data.visits.filter((row) => isIn(row, range));
  const outreach = data.outreach.filter((row) => isIn(row, range));
  const video = visits.filter(({ mode }) => mode === "video");
  const leadDays = visits.flatMap((row) => row.leadDays);
  const { unit, periods } = splitRange(range);

  return {
    visits: countByMode(visits),
    noShow: { part: total(visits, (row) => row.noShow), whole: total(visits, (row) => row.completed + row.noShow) },
    videoCompletion: {
      part: total(video, (row) => row.completed),
      whole: total(video, (row) => row.completed + row.noShow + row.cancelled),
    },
    intakesAsDrafted: {
      part: total(visits, (row) => row.intakesAsDrafted),
      whole: total(visits, (row) => row.intakesApproved),
    },
    reminders: {
      part: total(outreach, (row) => row.remindersBooked),
      whole: total(outreach, (row) => row.remindersSent),
    },
    careWonBack: {
      count: total(outreach, (row) => row.careWonBackCount),
      cents: total(outreach, (row) => row.careWonBackCents),
    },
    unit,
    periods: periods.map((period) => ({ ...period, counts: countByMode(visits.filter((row) => isIn(row, period))) })),
    vets: [...new Set(visits.map(({ vetId }) => vetId))]
      .map((id) => ({ id, counts: countByMode(visits.filter(({ vetId }) => vetId === id)) }))
      .sort((a, b) => visitTotal(b.counts) - visitTotal(a.counts)),
    lead: {
      medianDays: median(leadDays),
      bins: LEAD_BINS.map(({ from, to }) => ({ from, to, count: leadDays.filter((days) => from <= days && days <= to).length })),
    },
  };
}
