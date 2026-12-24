import type { Clinic, Payment, Service, Visit } from "./data";
import { refundCents } from "./schedule";

/** Where the money for one visit stands. Only what Stripe has confirmed counts as paid or refunded. */
export function paymentTotals(
  payments: Pick<Payment, "kind" | "status" | "amountCents">[],
  { status }: Pick<Visit, "status">,
  priceCents: number,
) {
  const sum = (kind: Payment["kind"], state: Payment["status"]) =>
    payments
      .filter((payment) => payment.kind === kind && payment.status === state)
      .reduce((total, { amountCents }) => total + amountCents, 0);
  const paidCents = sum("charge", "paid");
  const refundedCents = sum("refund", "paid");
  // Nobody owes money for a visit that does not happen, and a refund is not asked back.
  const isOff = ["cancelled", "no_show", "expired"].includes(status);
  const leftToPayCents = isOff ? 0 : Math.max(0, priceCents - paidCents);
  return {
    paidCents,
    refundedCents,
    leftToPayCents,
    // One request at a time, so the owner cannot pay twice.
    canAsk: leftToPayCents > 0 && sum("charge", "pending") === 0,
    // A refund that still waits must not be given a second time.
    refundableCents: paidCents - refundedCents - sum("refund", "pending"),
  };
}

/**
 * What the clinic's cancellation rule still gives back, or null when the visit happens and the rule says nothing.
 * shortcut: takes a cancelled visit as cancelled now, use the saved time when visits have one.
 */
export function ruleRefundCents(
  visit: Pick<Visit, "status" | "startsAt">,
  service: Pick<Service, "priceCents" | "depositCents">,
  settings: Pick<Clinic["settings"], "cancellationCutoffHours" | "lateCancelRefund">,
  refundableCents: number,
  now: string,
): number | null {
  if (!["booked", "cancelled", "no_show"].includes(visit.status)) return null;
  const keptCents = service.priceCents - refundCents(service, settings, visit.startsAt, now);
  return Math.max(0, refundableCents - keptCents);
}
