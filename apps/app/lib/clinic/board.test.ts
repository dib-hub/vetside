import { expect, test } from "vitest";
import { boardColumn } from "./board";
import { getClinic, getStaffMembers, getTodayMetrics, getTodayVisits } from "./data";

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

test("the dummy data is valid, and every visit points at a real vet and location", async () => {
  const [clinic, staff, visits] = await Promise.all([getClinic(), getStaffMembers(), getTodayVisits(), getTodayMetrics()]);
  const vetIds = staff.filter((member) => member.role === "vet").map((member) => member.id);
  const locationIds = clinic.locations.map((location) => location.id);
  for (const { vetId, locationId } of visits) {
    expect(vetIds).toContain(vetId);
    expect(locationIds).toContain(locationId);
  }
});
