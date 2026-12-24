import { expect, test } from "vitest";
import { can, type Capability, type Role, ROLES } from "./roles";

test("only a clinic admin opens reports", () => {
  expect(ROLES.filter((role) => can({ role }, "reports.view"))).toEqual(["clinic_admin"]);
});

test("only a vet approves an owner summary", () => {
  expect(ROLES.filter((role) => can({ role }, "owner_summaries.approve"))).toEqual(["vet"]);
});

test("front desk checks patients in but never opens clinical screens", () => {
  expect(can({ role: "front_desk" }, "visits.check_in")).toBe(true);
  for (const capability of ["intake.view", "vcpr.view", "referrals.view", "reminders.view"] as const) {
    expect(can({ role: "front_desk" }, capability)).toBe(false);
  }
});

test("a read-only console still shows everything and still takes the payment for the plan", () => {
  const readOnly = (role: Role, capability: Capability) => can({ role, isReadOnly: true }, capability);
  expect(readOnly("vet", "patients.clinical")).toBe(true);
  expect(readOnly("clinic_admin", "billing.manage")).toBe(true);
  expect(readOnly("vet", "visits.write")).toBe(false);
  expect(readOnly("vet", "reports.view")).toBe(false);
});

test("the Starter plan has no follow-ups, referrals or reports", () => {
  const starter = (capability: Capability) => can({ role: "clinic_admin", plan: "starter" }, capability);
  for (const capability of ["follow-ups.view", "follow-ups.manage", "referrals.view", "reports.view"] as const) {
    expect(starter(capability)).toBe(false);
  }
  expect(starter("estimates.view")).toBe(true);
});
