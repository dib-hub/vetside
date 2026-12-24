"use client";

import { useState } from "react";
import { CreditCard } from "lucide-react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/shared/banner";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";
import { Button } from "@/components/shared/button";
import type { Result } from "@/lib/result";

// shortcut: a placeholder for Stripe's Payment Element (confirmSetup when `saveOnly`), replace the dashed box once lib/stripe exists
export function PaymentForm({ payLabel, saveOnly = false, onPay, onPaid }: { payLabel: string; saveOnly?: boolean; onPay: () => Promise<Result>; onPaid?: () => void }) {
  const t = useTranslations("owner.pay");
  const { run, pending, error } = useRun();
  const [declined, setDeclined] = useState(false);
  return (
    <Panel className="grid gap-4">
      <div className="grid justify-items-center gap-2 rounded-lg border border-dashed border-input px-4 py-8 text-center text-muted-foreground">
        <CreditCard aria-hidden className="size-6" strokeWidth={1.5} />
        <p>{t("stripe_here")}</p>
      </div>
      <div role="alert">{declined && <Banner tone="danger">{t("declined")}</Banner>}</div>
      <ActionError error={error} />
      <Button className="sm:justify-self-start" disabled={pending} onClick={() => { setDeclined(false); run(onPay, onPaid); }}>{pending ? t("processing") : payLabel}</Button>
      <Button variant="ghost" className="sm:justify-self-start" onClick={() => setDeclined(true)}>{t("sample_decline")}</Button>
      <p className="text-sm text-muted-foreground">{t(saveOnly ? "save_note" : "pay_note")}</p>
    </Panel>
  );
}
