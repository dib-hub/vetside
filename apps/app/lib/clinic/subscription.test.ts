import { expect, test } from "vitest";
import { getClinic, getDemoSubscriptions } from "./data";
import { dateInZone, daysBetween } from "./dates";
import { isReadOnlyOn, readOnlyFrom } from "./subscription";

test("the console turns read only 14 days after a payment failed, and stays open until then", async () => {
  const { past_due_5: pastDue, growth_paid: paid } = await getDemoSubscriptions();
  expect(readOnlyFrom({ ...pastDue, pastDueSince: "2027-01-01" })).toBe("2027-01-15");
  expect(isReadOnlyOn({ ...pastDue, pastDueSince: "2027-01-01" }, "2027-01-14")).toBe(false);
  expect(isReadOnlyOn({ ...pastDue, pastDueSince: "2027-01-01" }, "2027-01-15")).toBe(true);
  expect(readOnlyFrom(paid)).toBeNull();
});

test("a canceled plan runs to the end of the paid period", async () => {
  const canceled = { ...(await getDemoSubscriptions()).growth_paid, status: "canceled" as const };
  expect(isReadOnlyOn(canceled, "2027-01-19")).toBe(false);
  expect(isReadOnlyOn(canceled, "2027-01-20")).toBe(true);
});

test("the demo states are what their names say", async () => {
  const [states, clinic] = await Promise.all([getDemoSubscriptions(), getClinic()]);
  const today = dateInZone(clinic.now, clinic.timezone);
  const daysPastDue = (since: string | null) => since && daysBetween(since, today);
  expect(daysPastDue(states.past_due_5.pastDueSince)).toBe(5);
  expect(daysPastDue(states.past_due_20.pastDueSince)).toBe(20);
  expect(Object.values(states).map((state) => isReadOnlyOn(state, today))).toEqual([false, false, false, false, true]);
  expect(daysBetween(today, states.growth_trial.trialEndsOn)).toBe(23);
});
