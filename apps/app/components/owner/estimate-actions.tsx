"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { DECLINE_REASONS } from "@repo/core/owner/schemas";
import { acceptEstimate, declineEstimate } from "@/lib/actions/owner";
import type { Estimate } from "@/lib/owner/types";
import { Choices } from "@/components/shared/choices";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { PaymentForm } from "./payment-form";
import { useRun } from "@/components/shared/use-run";

export function EstimateActions({ estimate, canPay }: { estimate: Estimate; canPay: boolean }) {
  const t = useTranslations("owner.estimate");
  const f = useFormatter();
  const [mode, setMode] = useState<"pay" | "decline" | null>(null);
  const [reason, setReason] = useState<(typeof DECLINE_REASONS)[number] | null>(null);
  const { run, pending, error } = useRun();
  const deposit = f.number(estimate.deposit_cents / 100, { style: "currency", currency: estimate.currency });

  if (mode === "pay")
    return (
      <div className="grid gap-3">
        <PaymentForm payLabel={t("pay_deposit", { amount: deposit })} onPay={() => acceptEstimate(estimate.id)} />
        <Button variant="ghost" className="sm:justify-self-start" onClick={() => setMode(null)}>{t("back_out")}</Button>
      </div>
    );
  if (mode === "decline")
    return (
      <Panel className="grid gap-4">
        <Choices legend={t("why")} name="reason" value={reason} onChange={setReason} options={DECLINE_REASONS.map((r) => ({ value: r, label: t(`reason_${r}`) }))} />
        <ActionError error={error} />
        <Button className="sm:justify-self-start" disabled={!reason || pending} onClick={() => reason && run(() => declineEstimate(estimate.id, reason))}>{t("send")}</Button>
        <Button variant="ghost" className="sm:justify-self-start" onClick={() => setMode(null)}>{t("back_out")}</Button>
      </Panel>
    );
  return (
    <div className="grid gap-3 sm:flex">
      {canPay && <Button onClick={() => setMode("pay")}>{t("accept", { amount: deposit })}</Button>}
      <Button variant="outline" onClick={() => setMode("decline")}>{t("not_now")}</Button>
    </div>
  );
}
