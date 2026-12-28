import type { Clinic, Payment, Visit } from "./data";
import { canCancel, refundCents } from "./schedule";

/** Nobody pays for a visit that does not happen, so its open pay link is closed. */
export const isOff = ({ status }: Pick<Visit, "status">): boolean => ["cancelled", "no_show", "expired"].includes(status);

/** Where the money for one visit stands. Only what Stripe has confirmed counts as paid or refunded. */
export function paymentTotals(
  payments: Pick<Payment, "kind" | "status" | "amountCents">[],
  visit: Pick<Visit, "status" | "priceCents">,
) {
  const sum = (kind: Payment["kind"], state: Payment["status"]) =>
    payments
      .filter((payment) => payment.kind === kind && payment.status === state)
      .reduce((total, { amountCents }) => total + amountCents, 0);
  const paidCents = sum("charge", "paid");
  const refundedCents = sum("refund", "paid");
  // A refund is not asked back.
  const leftToPayCents = isOff(visit) ? 0 : Math.max(0, visit.priceCents - paidCents);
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
  visit: Pick<Visit, "status" | "startsAt" | "priceCents" | "depositCents">,
  settings: Pick<Clinic["settings"], "cancellationCutoffHours" | "lateCancelRefund">,
  refundableCents: number,
  now: string,
): number | null {
  if (!canCancel(visit) && !["cancelled", "no_show"].includes(visit.status)) return null;
  const keptCents = visit.priceCents - refundCents(visit, settings, now);
  return Math.max(0, refundableCents - keptCents);
}

/** One refund for each payment it gives back from, the newest payment first, because Stripe refunds them one by one. */
export function splitRefund(
  payments: Pick<Payment, "id" | "kind" | "status" | "amountCents" | "card" | "chargeId">[],
  amountCents: number,
) {
  let leftCents = amountCents;
  return payments
    .filter(({ kind, status }) => kind === "charge" && status === "paid")
    .toReversed()
    .flatMap(({ id, card, amountCents: chargedCents }) => {
      const givenCents = payments
        .filter(({ kind, status, chargeId }) => kind === "refund" && status !== "failed" && chargeId === id)
        .reduce((total, refund) => total + refund.amountCents, 0);
      const partCents = Math.min(leftCents, chargedCents - givenCents);
      leftCents -= partCents;
      return partCents > 0 ? { chargeId: id, card, amountCents: partCents } : [];
    });
}
