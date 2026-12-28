"use client";

import { useState } from "react";
import { CreditCard } from "lucide-react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/shared/banner";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";
import { Button } from "@/components/shared/button";
import type { SavedCard } from "@/lib/owner/types";
import type { Result } from "@/lib/result";

// shortcut: a placeholder for Stripe's Payment Element (confirmSetup when `saveOnly`), replace the dashed box once lib/stripe exists
/** With a `card` the clinic already has, the owner only confirms it. */
export function PaymentForm({ payLabel, saveOnly = false, card, onPay, onPaid }: { payLabel: string; saveOnly?: boolean; card?: SavedCard; onPay: () => Promise<Result>; onPaid?: () => void }) {
  const t = useTranslations("owner.pay");
  const saved = useTranslations("owner.payments");
  const { run, pending, error } = useRun();
  const [declined, setDeclined] = useState(false);
  return (
    <Panel className="grid gap-4">
      {card ? <p className="flex items-center gap-2 font-medium tabular-nums"><CreditCard aria-hidden className="size-5" strokeWidth={1.5} />{saved("card", { brand: card.brand, last4: card.last4 })}</p> : <div className="grid justify-items-center gap-2 rounded-lg border border-dashed border-input px-4 py-8 text-center text-muted-foreground">
        <CreditCard aria-hidden className="size-6" strokeWidth={1.5} />
        <p>{t("stripe_here")}</p>
      </div>}
      <div role="alert">{declined && <Banner tone="danger">{t("declined")}</Banner>}</div>
      <ActionError error={error} />
      <Button className="sm:justify-self-start" disabled={pending} onClick={() => { setDeclined(false); run(onPay, onPaid); }}>{pending ? t("processing") : payLabel}</Button>
      {!card && <Button variant="ghost" className="sm:justify-self-start" onClick={() => setDeclined(true)}>{t("sample_decline")}</Button>}
      <p className="text-sm text-muted-foreground">{t(saveOnly ? "save_note" : "pay_note")}</p>
    </Panel>
  );
}
