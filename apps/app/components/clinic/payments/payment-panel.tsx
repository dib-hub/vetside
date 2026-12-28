"use client";

import { SendIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { PAYMENT_TONE, StatusBadge } from "@/components/shared/status-badge";
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Clinic, Payment, Visit } from "@/lib/clinic/data";
import { isOff, paymentTotals, ruleRefundCents, splitRefund } from "@/lib/clinic/payments";
import { canCancel } from "@/lib/clinic/schedule";
import type { Option } from "../filter";
import { useVisit } from "../schedule-context";
import { SidePanel } from "../side-panel";
import { useTabList } from "../tab-data";
import { useMoney } from "../use-money";
import { RefundForm } from "./refund-form";

const TITLE_ID = "payment-title";
const BY_RULE = "-by-rule";

/** The money for one visit. Nothing counts before Stripe confirms it, so what staff do here only adds a waiting row. */
export function PaymentPanel({
  visit: savedVisit,
  payments: saved,
  staff,
  viewerId,
  clinic: { now, timezone, settings },
  canManage,
}: {
  visit: Visit;
  payments: Payment[];
  staff: Option[];
  viewerId: string;
  clinic: Pick<Clinic, "now" | "timezone" | "settings">;
  canManage: boolean;
}) {
  const t = useTranslations("payments");
  const tStatus = useTranslations("status.payment");
  const format = useFormatter();
  const [visit] = useVisit(savedVisit);
  const [all, savePayment] = useTabList("payments", saved);
  const payments = all.filter(({ visitId }) => visitId === visit.id);
  const [done, setDone] = useState<{ what: "link" | "give"; amountCents: number } | null>(null);
  const [isRefunding, setIsRefunding] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const linkButton = useRef<HTMLButtonElement>(null);

  const totals = paymentTotals(payments, visit);
  const ruleCents = ruleRefundCents(visit, settings, totals.refundableCents, now);
  const inCurrency = useMoney();
  const money = (cents: number) => inCurrency(cents, visit.currency);
  const isClosed = ({ kind, status }: Payment) => kind === "charge" && status === "pending" && isOff(visit);

  function add(changes: Pick<Payment, "kind" | "amountCents"> & Partial<Payment>) {
    savePayment({
      id: crypto.randomUUID(),
      visitId: visit.id,
      currency: visit.currency,
      status: "pending",
      at: now,
      card: null,
      chargeId: null,
      reason: null,
      byId: null,
      ...changes,
    });
  }

  // The owner gets the refund of the cancellation rule without anyone asking for it.
  // shortcut: added when someone opens the visit, the server does it at the moment the visit is cancelled.
  const wasEndedHere = savedVisit.status !== visit.status && (visit.status === "cancelled" || visit.status === "no_show");
  const owesRuleRefund = wasEndedHere && !payments.some(({ id }) => id.endsWith(BY_RULE));
  useEffect(() => {
    if (!owesRuleRefund || !ruleCents) return;
    for (const part of splitRefund(payments, ruleCents)) add({ ...part, id: `${part.chargeId}${BY_RULE}`, kind: "refund" });
  });

  const facts = [
    { key: "price", cents: visit.priceCents },
    { key: "deposit", cents: visit.depositCents },
    { key: "paid", cents: totals.paidCents },
    ...(totals.refundedCents > 0 ? [{ key: "refunded" as const, cents: totals.refundedCents }] : []),
    { key: "leftToPay", cents: totals.leftToPayCents },
  ] as const;

  return (
    <section
      aria-labelledby={TITLE_ID}
      className="@container flex flex-col gap-4 rounded-lg border border-border bg-card p-4 text-sm text-card-foreground"
    >
      <h2 id={TITLE_ID} ref={heading} tabIndex={-1} className="scroll-mt-20 font-display text-xl outline-none">
        {t("title")}
      </h2>
      <dl className="divide-y divide-border border-y border-border tabular-nums">
        {facts.map(({ key, cents }) => (
          <div key={key} className="flex justify-between gap-4 py-2">
            <dt className={key === "leftToPay" ? "font-medium" : "text-muted-foreground"}>{t(key)}</dt>
            <dd className={key === "leftToPay" ? "font-medium" : undefined}>{money(cents)}</dd>
          </div>
        ))}
      </dl>

      {payments.length === 0 ? (
        <p>{t("none")}</p>
      ) : (
        <div>
          <h3 className="mb-1 font-medium">{t("history")}</h3>
          <ul className="divide-y divide-border">
            {payments.map((payment) => {
              const { id, kind, amountCents, status, at, card, reason, byId } = payment;
              return (
                <li key={id} className="grid gap-x-4 gap-y-1 py-3 @md:grid-cols-[9.5rem_minmax(0,1fr)]">
                  <time dateTime={at} className="font-mono text-muted-foreground tabular-nums">
                    {format.dateTime(new Date(at), {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: timezone,
                    })}
                  </time>
                  <div className="flex min-w-0 flex-col gap-1 wrap-break-word">
                    <p className="flex justify-between gap-4 font-medium tabular-nums">
                      {t(kind === "refund" ? "refund" : card ? "charge" : "payLink")}
                      <span>{money(amountCents)}</span>
                    </p>
                    {card && <p>{t("card", { brand: t(`brands.${card.brand}`), last4: card.last4 })}</p>}
                    {kind === "refund" && <p>{reason ?? t("byRule")}</p>}
                    {byId && (
                      <p className="text-muted-foreground">
                        {t("by", { name: staff.find((member) => member.id === byId)?.name ?? "" })}
                      </p>
                    )}
                    {isClosed(payment) ? (
                      <StatusBadge tone="neutral">{t("linkClosed")}</StatusBadge>
                    ) : (
                      <StatusBadge tone={PAYMENT_TONE[status]}>{tStatus(status)}</StatusBadge>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p role="status" className="font-medium empty:sr-only">
        {done && t(`${done.what}.done`, { amount: money(done.amountCents) })}
      </p>
      {payments.some((payment) => payment.status === "pending" && !isClosed(payment)) && <p className="text-muted-foreground">{t("waiting")}</p>}

      {canManage && (totals.canAsk || totals.refundableCents > 0) && (
        <div className="flex flex-wrap gap-3">
          {totals.canAsk && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button ref={linkButton}>
                  <SendIcon aria-hidden strokeWidth={1.5} />
                  {t("link.open", { amount: money(totals.leftToPayCents) })}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent
                title={t("link.title", { owner: visit.ownerName, amount: money(totals.leftToPayCents) })}
                body={t("link.body")}
                cancelLabel={t("link.cancel")}
                confirm={
                  <Button
                    onClick={() => {
                      add({ kind: "charge", amountCents: totals.leftToPayCents, byId: viewerId });
                      setDone({ what: "link", amountCents: totals.leftToPayCents });
                    }}
                  >
                    {t("link.confirm")}
                  </Button>
                }
                onCloseAutoFocus={(event) => {
                  event.preventDefault();
                  // The button is gone while the link waits.
                  (linkButton.current ?? heading.current)?.focus();
                }}
              />
            </AlertDialog>
          )}
          {totals.refundableCents > 0 && (
            <Button
              variant="outline"
              onClick={() => {
                setDone(null);
                setIsRefunding(true);
              }}
            >
              {t("give.open")}
            </Button>
          )}
        </div>
      )}

      <SidePanel
        title={t("give.title", { owner: visit.ownerName })}
        about={t("give.about", { amount: money(totals.refundableCents) })}
        isOpen={isRefunding}
        onClose={() => setIsRefunding(false)}
        focusAfter={TITLE_ID}
      >
        <RefundForm
          ownerName={visit.ownerName}
          leftCents={totals.refundableCents}
          ruleCents={ruleCents}
          isStillBooked={canCancel(visit)}
          currency={visit.currency}
          onRefund={(amountCents, reason) => {
            for (const part of splitRefund(payments, amountCents)) add({ ...part, kind: "refund", reason, byId: viewerId });
            setDone({ what: "give", amountCents });
            setIsRefunding(false);
          }}
        />
      </SidePanel>
    </section>
  );
}
