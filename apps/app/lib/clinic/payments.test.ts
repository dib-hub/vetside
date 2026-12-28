import { expect, test } from "vitest";
import { getClinic, getPayments, getServices, getStaffMembers, getVisits, type Payment } from "./data";
import { paymentTotals, ruleRefundCents, splitRefund } from "./payments";
import { refundSchemaFor } from "./setup-schemas";

const charge = (amountCents: number, status: Payment["status"] = "paid") => ({ kind: "charge", status, amountCents }) as const;
const refund = (amountCents: number, status: Payment["status"] = "paid") => ({ kind: "refund", status, amountCents }) as const;
const booked = { status: "booked", priceCents: 6500 } as const;

test("only confirmed money counts, and nothing can be asked or given twice", () => {
  expect(paymentTotals([], booked)).toEqual({
    paidCents: 0,
    refundedCents: 0,
    leftToPayCents: 6500,
    canAsk: true,
    refundableCents: 0,
  });
  expect(paymentTotals([charge(2000), charge(4500, "failed")], booked)).toMatchObject({
    paidCents: 2000,
    leftToPayCents: 4500,
    canAsk: true,
  });
  expect(paymentTotals([charge(2000), charge(4500, "pending")], booked)).toMatchObject({
    paidCents: 2000,
    leftToPayCents: 4500,
    canAsk: false,
    refundableCents: 2000,
  });
  // A refund that waits lowers what can still be given back, not what was given back. One that failed does neither.
  expect(paymentTotals([charge(6500), refund(1000), refund(2000, "pending"), refund(500, "failed")], booked)).toEqual({
    paidCents: 6500,
    refundedCents: 1000,
    leftToPayCents: 0,
    canAsk: false,
    refundableCents: 3500,
  });
});

test("nobody owes money for a visit that did not happen", () => {
  for (const status of ["cancelled", "no_show", "expired"] as const) {
    expect(paymentTotals([charge(2000)], { ...booked, status })).toMatchObject({ leftToPayCents: 0, canAsk: false });
  }
});

test("the cancellation rule gives back what is paid above what the clinic keeps", () => {
  const price = { priceCents: 6500, depositCents: 2000 };
  const now = "2027-01-14T18:35:00Z";
  const rule = (
    startsAt: string,
    refundableCents: number,
    lateCancelRefund: "full" | "keep_deposit" | "none" = "keep_deposit",
    status: "booked" | "checked_in" | "in_progress" | "completed" | "no_show" = "booked",
  ) => ruleRefundCents({ ...price, status, startsAt }, { cancellationCutoffHours: 24, lateCancelRefund }, refundableCents, now);
  const inTime = "2027-01-15T18:35:00Z";
  const late = "2027-01-15T18:34:00Z";
  expect(rule(inTime, 6500)).toBe(6500);
  expect(rule(inTime, 2000)).toBe(2000);
  expect(rule(late, 6500)).toBe(4500);
  expect(rule(late, 2000)).toBe(0);
  expect(rule(late, 6500, "none")).toBe(0);
  expect(rule(late, 2000, "full")).toBe(2000);
  // Part of it went back before: the clinic still keeps no more than the deposit.
  expect(rule(late, 3000)).toBe(1000);
  expect(rule(late, 6500, "keep_deposit", "no_show")).toBe(4500);
  // A checked-in visit can still be cancelled, one that runs or is over cannot.
  expect(rule(late, 6500, "keep_deposit", "checked_in")).toBe(4500);
  expect(rule(late, 6500, "keep_deposit", "in_progress")).toBeNull();
  expect(rule(late, 6500, "keep_deposit", "completed")).toBeNull();
});

test("a refund is taken from each payment, and never more than that payment has left", () => {
  const visa = { brand: "visa", last4: "8260" } as const;
  const paid = (id: string, amountCents: number, status: Payment["status"] = "paid") => ({ ...charge(amountCents, status), id, card: visa, chargeId: null });
  const given = (chargeId: string, amountCents: number, status: Payment["status"] = "paid") => ({ ...refund(amountCents, status), id: `r-${chargeId}-${amountCents}`, card: visa, chargeId });
  const parts = (payments: Parameters<typeof splitRefund>[0], amountCents: number) =>
    splitRefund(payments, amountCents).map((part) => [part.chargeId, part.amountCents]);
  const deposit = paid("deposit", 2500);
  const rest = paid("rest", 7000);
  expect(parts([deposit, rest], 7000)).toEqual([["rest", 7000]]);
  expect(parts([deposit, rest], 7001)).toEqual([["rest", 7000], ["deposit", 1]]);
  expect(parts([deposit, rest], 9500)).toEqual([["rest", 7000], ["deposit", 2500]]);
  // What went back before, or waits, is gone. A refund or payment that failed does not count.
  expect(parts([deposit, rest, given("rest", 6000), given("rest", 500, "pending")], 3000)).toEqual([["rest", 500], ["deposit", 2500]]);
  expect(parts([deposit, rest, given("rest", 7000, "failed")], 7000)).toEqual([["rest", 7000]]);
  expect(parts([deposit, paid("rest", 7000, "failed")], 2500)).toEqual([["deposit", 2500]]);
  expect(parts([], 100)).toEqual([]);
});

test("a refund is at least a cent, at most what is left, and has a reason", () => {
  const schema = refundSchemaFor(4500);
  const problems = (values: { size: "full" | "part"; amount: string; reason: string }) =>
    schema.safeParse(values).error?.issues.map(({ path, message }) => [path[0], message]) ?? [];
  const part = (amount: string) => problems({ size: "part", amount, reason: "Goodwill" });
  expect(part("45.00")).toEqual([]);
  expect(part("0.01")).toEqual([]);
  for (const amount of ["45.01", "0", "-5", "", "all"]) expect(part(amount)).toEqual([["amount", "refundAmount"]]);
  expect(problems({ size: "part", amount: "50", reason: " " }).sort()).toEqual([
    ["amount", "refundAmount"],
    ["reason", "refundReason"],
  ]);
  expect(schema.parse({ size: "full", amount: "", reason: "Goodwill" })).toEqual({ amountCents: 4500, reason: "Goodwill" });
});

test("the demo payments agree with the visits, the services and the settings", async () => {
  const [visits, services, staff, { settings }] = await Promise.all([getVisits(), getServices(), getStaffMembers(), getClinic()]);
  expect(settings.lateCancelRefund).toBe("keep_deposit");
  const seen = new Set<string>();
  for (const visit of visits) {
    const { priceCents, depositCents, currency: visitCurrency } = visit;
    expect(services.find(({ id }) => id === visit.serviceId), visit.id).toMatchObject({ priceCents, depositCents, currency: visitCurrency });
    const payments = await getPayments(visit.id);
    const { paidCents, refundedCents, leftToPayCents, refundableCents } = paymentTotals(payments, visit);
    const has = (kind: Payment["kind"], status: Payment["status"]) =>
      payments.some((payment) => payment.kind === kind && payment.status === status);

    expect(paidCents, visit.id).toBeLessThanOrEqual(priceCents);
    expect(refundableCents, visit.id).toBeGreaterThanOrEqual(0);
    // Online, the owner pays at least the deposit to book. What staff book is settled later (decision 12).
    if (paidCents > 0) expect(paidCents, visit.id).toBeGreaterThanOrEqual(depositCents);
    // Everything that is left can go back, so no refund took more than its payment.
    expect(splitRefund(payments, refundableCents).reduce((sum, part) => sum + part.amountCents, 0), visit.id).toBe(refundableCents);
    for (const { currency, kind, at, byId, reason, card, status, chargeId } of payments) {
      expect(currency).toBe(visitCurrency);
      const charged = payments.find(({ id }) => id === chargeId);
      if (kind === "refund") expect(charged, visit.id).toMatchObject({ kind: "charge", status: "paid", card });
      else expect(chargeId).toBeNull();
      if (byId) expect(staff.map(({ id }) => id)).toContain(byId);
      if (kind === "refund" && byId) expect(reason).toBeTruthy();
      if (kind === "charge" && status === "paid") expect(card).not.toBeNull();
      expect(Date.parse(at)).toBeGreaterThan(0);
    }

    if (visit.status === "pending_payment") {
      expect([paidCents, has("charge", "pending")], visit.id).toEqual([0, true]);
      seen.add("waits for payment");
    } else if (visit.status === "no_show" && paidCents > 0) {
      expect(paidCents - refundedCents, visit.id).toBe(depositCents);
      seen.add("no-show keeps the deposit");
    } else if (visit.status === "cancelled" && paidCents > 0) {
      expect(refundedCents, visit.id).toBe(paidCents);
      seen.add("fully refunded");
    } else if (refundedCents > 0) seen.add("partly refunded");
    else if (depositCents === 0 && payments.length === 0) seen.add("no deposit");
    else if (has("charge", "failed")) seen.add("failed");
    else if (has("charge", "pending")) seen.add("pending");
    else if (paidCents > 0) seen.add(leftToPayCents === 0 ? "paid in full" : "deposit only");
  }
  expect([...seen].sort()).toEqual([
    "deposit only",
    "failed",
    "fully refunded",
    "no deposit",
    "no-show keeps the deposit",
    "paid in full",
    "partly refunded",
    "pending",
    "waits for payment",
  ]);
});
