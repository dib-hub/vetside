import { expect, test } from "vitest";
import { can, ROLES } from "./roles";

test("only a clinic admin opens reports", () => {
  expect(ROLES.filter((role) => can(role, "reports.view"))).toEqual(["clinic_admin"]);
});

test("only a vet approves an owner summary", () => {
  expect(ROLES.filter((role) => can(role, "owner_summaries.approve"))).toEqual(["vet"]);
});

test("front desk checks patients in but never opens clinical screens", () => {
  expect(can("front_desk", "visits.check_in")).toBe(true);
  for (const capability of ["intake.view", "vcpr.view", "referrals.view", "reminders.view"] as const) {
    expect(can("front_desk", capability)).toBe(false);
  }
});
