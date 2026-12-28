import type { AvailabilityRule, TimeOff, Visit } from "@/lib/clinic/data";
import { minutesOf, weekdayOf } from "@/lib/clinic/dates";
import { DAY_MIN, minutesOnDate } from "@/lib/clinic/schedule";

/** Minutes after midnight on the clinic's clock. */
type Span = { from: number; to: number };
type Entry = { span: Span } & ({ visit: Visit; block?: undefined } | { block: TimeOff; visit?: undefined });

/** An entry is drawn at least this tall, so it can be tapped: 44 of the grid's 96 pixels an hour. */
const SHORTEST_DRAWN_MIN = 28;

/** One vet on one date: a vet's column in the day view, a day's column in the week view. */
export type Column = {
  key: string;
  title: string;
  /** Marks today in the week view. */
  note?: string;
  date: string;
  vetId: string;
  isToday: boolean;
  hours: Span[];
  entries: (Entry & { lane: number; lanes: number })[];
};

/** What a vet has on a date, in order. A cancelled visit or a lapsed hold has given its place back. */
export function columnContent(
  { date, vetId }: Pick<Column, "date" | "vetId">,
  { availability, visits, timeOff }: { availability: AvailabilityRule[]; visits: Visit[]; timeOff: TimeOff[] },
  timeZone: string,
): Pick<Column, "hours" | "entries"> {
  const entries: Entry[] = [];
  for (const block of timeOff) {
    const span = block.vetId === vetId && minutesOnDate(block, date, timeZone);
    if (span) entries.push({ span, block });
  }
  for (const visit of visits) {
    const isShown = visit.vetId === vetId && visit.status !== "cancelled" && visit.status !== "expired";
    const span = isShown && minutesOnDate(visit, date, timeZone);
    if (span) entries.push({ span, visit });
  }
  return {
    hours: availability
      .filter((rule) => rule.vetId === vetId && rule.weekday === weekdayOf(date))
      .map(({ from, to }) => ({ from: minutesOf(from), to: minutesOf(to) })),
    entries: intoLanes(entries.sort((a, b) => a.span.from - b.span.from)),
  };
}

/** Puts entries that overlap next to each other, such as visits in a time that was blocked later. */
function intoLanes(entries: Entry[]): Column["entries"] {
  const placed: Column["entries"] = [];
  let group: Column["entries"] = [];
  let laneEnds: number[] = [];
  for (const entry of entries) {
    const { from, to } = entry.span;
    if (laneEnds.every((end) => end <= from)) {
      group = [];
      laneEnds = [];
    }
    const freeLane = laneEnds.findIndex((end) => end <= from);
    const lane = freeLane === -1 ? laneEnds.length : freeLane;
    laneEnds[lane] = Math.max(to, from + SHORTEST_DRAWN_MIN);
    const next = { ...entry, lane, lanes: 1 };
    group.push(next);
    placed.push(next);
    for (const neighbor of group) neighbor.lanes = laneEnds.length;
  }
  return placed;
}

/** The whole hours to draw: every working hour, visit and blocked hour, or 9 to 5 when there are none. */
export function shownHours(columns: Column[]): Span {
  const spans = columns.flatMap(({ hours, entries }) => [
    ...hours,
    ...entries.flatMap(({ span: { from, to }, block }) => {
      if (!block) return [{ from, to }];
      // A block that runs past midnight fills the day to its edge, and one hour of it is enough to see.
      if (from === 0 && to === DAY_MIN) return [];
      return [{ from: from === 0 ? Math.max(to - 60, 0) : from, to: to === DAY_MIN ? Math.min(from + 60, DAY_MIN) : to }];
    }),
  ]);
  if (spans.length === 0) return { from: 9 * 60, to: 17 * 60 };
  return {
    from: Math.floor(Math.min(...spans.map(({ from }) => from)) / 60) * 60,
    to: Math.ceil(Math.max(...spans.map(({ to }) => to)) / 60) * 60,
  };
}
