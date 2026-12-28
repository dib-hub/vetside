import { expect, test } from "vitest";
import { boardColumn, isForToday } from "./board";
import { getTodayVisits } from "./data";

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

test("an older visit stays on Today until its owner has the summary", () => {
  const isShown = (startsAt: string, ownerSummaryStatus: "draft" | "approved" | "sent" | null) =>
    isForToday({ startsAt, ownerSummaryStatus }, "2027-01-14", "America/Los_Angeles");
  expect(isShown("2027-01-14T08:00:00Z", null)).toBe(true);
  // Still the evening before in the clinic.
  expect(isShown("2027-01-14T07:59:00Z", null)).toBe(false);
  expect(isShown("2027-01-14T07:59:00Z", "draft")).toBe(true);
  expect(isShown("2027-01-04T18:00:00Z", "approved")).toBe(true);
  expect(isShown("2027-01-04T18:00:00Z", "sent")).toBe(false);
  expect(isShown("2027-01-15T18:00:00Z", "draft")).toBe(false);
});

test("Today has today's visits and one older summary to approve", async () => {
  const visits = await getTodayVisits();
  const older = visits.filter(({ startsAt }) => !startsAt.startsWith("2027-01-14"));
  expect(visits).toHaveLength(17);
  expect(older.map(({ pet, ownerSummaryStatus }) => [pet.name, ownerSummaryStatus])).toEqual([["Clover", "draft"]]);
});
