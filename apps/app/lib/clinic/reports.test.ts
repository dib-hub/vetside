import { expect, test } from "vitest";
import { parseCsv, toCsv } from "./csv";
import { getReportData } from "./data";
import { buildReport, parseRange, presetRange, readRange, type Share, splitRange, visitTotal } from "./reports";

const FIRST = "2026-10-01";
const TODAY = "2027-01-14";

test("the last 30 days give the rates that Today and the reports show", async () => {
  const data = await getReportData();
  const percent = ({ part, whole }: Share) => Math.round((part / whole) * 100);

  const thirtyDays = buildReport(data, readRange({}, FIRST, TODAY));
  expect(percent(thirtyDays.noShow)).toBe(6);
  expect(percent(thirtyDays.videoCompletion)).toBe(93);
  expect(percent(thirtyDays.intakesAsDrafted)).toBe(78);
  expect(percent(thirtyDays.reminders)).toBe(34);
  expect(buildReport(data, presetRange("month", TODAY)).careWonBack.cents).toBe(486_000);
});

test("the parts of a report add up to its total in every period", async () => {
  const data = await getReportData();
  for (const params of [{ range: "7d" }, {}, { range: "90d" }, { range: "month" }, { from: FIRST, to: TODAY }]) {
    const report = buildReport(data, readRange(params, FIRST, TODAY));
    const visits = visitTotal(report.visits);
    const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
    expect(visits).toBeGreaterThan(0);
    expect(sum(report.periods.map(({ counts }) => visitTotal(counts)))).toBe(visits);
    expect(sum(report.vets.map(({ counts }) => visitTotal(counts)))).toBe(visits);
    expect(sum(report.lead.bins.map(({ count }) => count))).toBe(visits);
  }
});

test("a period without data has no rates and no median", async () => {
  const report = buildReport(await getReportData(), { from: "2027-01-10", to: "2027-01-10" });
  expect(report.noShow).toEqual({ part: 0, whole: 0 });
  expect(report.lead.medianDays).toBeNull();
  expect(report.vets).toEqual([]);
});

test("the median is the middle day, or halfway between the two in the middle", () => {
  const report = (leadDays: number[]) =>
    buildReport(
      {
        firstDay: FIRST,
        visits: [
          { date: TODAY, vetId: "a", mode: "video", completed: 1, noShow: 0, cancelled: 0, intakesApproved: 0, intakesAsDrafted: 0, leadDays },
        ],
        outreach: [],
      },
      { from: TODAY, to: TODAY },
    ).lead.medianDays;
  expect([[10, 0, 2], [10, 0, 2, 3], [4]].map(report)).toEqual([2, 2.5, 4]);
});

test("a range includes both of its days, and one that cannot be used falls back to 30 days", () => {
  expect(presetRange("7d", TODAY)).toEqual({ from: "2027-01-08", to: TODAY });
  expect(presetRange("30d", TODAY)).toEqual({ from: "2026-12-16", to: TODAY });
  expect(presetRange("month", TODAY)).toEqual({ from: "2027-01-01", to: TODAY });
  expect(readRange({ from: "2026-12-01", to: "2026-12-31", range: "7d" }, FIRST, TODAY)).toEqual({
    from: "2026-12-01",
    to: "2026-12-31",
    preset: null,
  });
  for (const wrong of [
    { from: "2027-01-10", to: "2027-01-09" },
    { from: "2026-09-30", to: "2026-12-31" },
    { from: "2027-01-10", to: "2027-01-15" },
    { from: "2027-02-30", to: TODAY },
    { from: ["2027-01-01", "2027-01-02"], to: TODAY },
    { from: "2027-01-01" },
  ]) {
    expect(parseRange(wrong, FIRST, TODAY)).toBeNull();
    expect(readRange(wrong, FIRST, TODAY).preset).toBe("30d");
  }
});

test("a new clinic's period starts on its first day, so the shown dates can be used", () => {
  const range = readRange({}, "2027-01-05", TODAY);
  expect(range).toEqual({ from: "2027-01-05", to: TODAY, preset: "30d" });
  expect(parseRange(range, "2027-01-05", TODAY)).not.toBeNull();
});

test("a period is cut into days, weeks from Monday, or months", () => {
  expect(splitRange({ from: "2027-01-01", to: TODAY })).toMatchObject({ unit: "day", periods: { length: 14 } });
  expect(splitRange({ from: "2026-12-16", to: TODAY })).toEqual({
    unit: "week",
    periods: [
      { from: "2026-12-16", to: "2026-12-20" },
      { from: "2026-12-21", to: "2026-12-27" },
      { from: "2026-12-28", to: "2027-01-03" },
      { from: "2027-01-04", to: "2027-01-10" },
      { from: "2027-01-11", to: TODAY },
    ],
  });
  expect(splitRange({ from: FIRST, to: TODAY }).periods).toEqual([
    { from: FIRST, to: "2026-10-31" },
    { from: "2026-11-01", to: "2026-11-30" },
    { from: "2026-12-01", to: "2026-12-31" },
    { from: "2027-01-01", to: TODAY },
  ]);
});

test("a CSV file runs nothing in a spreadsheet and keeps accents, commas and quotes", () => {
  const csv = toCsv([
    ["Vet", "Visits"],
    ["=HYPERLINK(1)", "+1"],
    ["-2", "@x"],
    ["\tTab", "Zoë, \"Zo\"\nline"],
  ]);
  expect(csv.startsWith("\uFEFFVet,Visits\r\n")).toBe(true);
  expect(parseCsv(csv.slice(1))).toEqual([
    ["Vet", "Visits"],
    ["'=HYPERLINK(1)", "'+1"],
    ["'-2", "'@x"],
    ["'\tTab", "Zoë, \"Zo\"\nline"],
  ]);
});
