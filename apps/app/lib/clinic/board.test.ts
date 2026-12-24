import { expect, test } from "vitest";
import { boardColumn } from "./board";
import { getTodayMetrics, getTodayVisits } from "./data";

const visit = { status: "booked", intakeStatus: "approved", ownerSummaryStatus: null } as const;

test("a booked visit waits for approval only while its intake summary does", () => {
  expect(boardColumn(visit)).toBe("upcoming");
  expect(boardColumn({ ...visit, intakeStatus: "summary_ready" })).toBe("needs_approval");
});

test("a checked-in visit stays in the waiting room even with an unapproved intake", () => {
  expect(boardColumn({ ...visit, status: "checked_in", intakeStatus: "summary_ready" })).toBe("waiting");
});

test("a completed visit is done only once the owner summary is sent", () => {
  expect(boardColumn({ ...visit, status: "completed" })).toBe("needs_approval");
  expect(boardColumn({ ...visit, status: "completed", ownerSummaryStatus: "approved" })).toBe("needs_approval");
  expect(boardColumn({ ...visit, status: "completed", ownerSummaryStatus: "sent" })).toBe("done");
});

test("cancelled and unpaid visits are not on the board", () => {
  expect(boardColumn({ ...visit, status: "cancelled" })).toBeNull();
  expect(boardColumn({ ...visit, status: "pending_payment" })).toBeNull();
});

test("Today has only today's visits", async () => {
  const [visits] = await Promise.all([getTodayVisits(), getTodayMetrics()]);
  expect(visits).toHaveLength(16);
  expect(new Set(visits.map(({ startsAt }) => startsAt.slice(0, 10)))).toEqual(new Set(["2027-01-14"]));
});
