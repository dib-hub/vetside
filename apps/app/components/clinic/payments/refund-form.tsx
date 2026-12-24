"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { ChoiceField, FieldGroup, TextareaField, TextField } from "@/components/shared/form-fields";
import { AlertDialog, AlertDialogContent } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { fromCents } from "@/lib/clinic/money";
import { refundSchemaFor } from "@/lib/clinic/setup-schemas";
import { useFields } from "../setup/setup-form";

/** Asks how much to give back and why. Starts from what the clinic's own rule gives back. */
export function RefundForm({
  ownerName,
  leftCents,
  ruleCents,
  isStillBooked,
  currency,
  onRefund,
}: {
  ownerName: string;
  leftCents: number;
  /** Null when the cancellation rule does not apply. */
  ruleCents: number | null;
  isStillBooked: boolean;
  currency: string;
  onRefund: (amountCents: number, reason: string) => void;
}) {
  const t = useTranslations("payments.give");
  const format = useFormatter();
  const money = (cents: number) => format.number(cents / 100, { style: "currency", currency });
  const isFullByRule = ruleCents === null || ruleCents === leftCents;
  const form = useForm({
    resolver: zodResolver(refundSchemaFor(leftCents)),
    defaultValues: {
      size: isFullByRule ? ("full" as const) : ("part" as const),
      amount: ruleCents && !isFullByRule ? fromCents(ruleCents) : "",
      reason: "",
    },
  });
  const field = useFields(form);
  const size = useWatch({ control: form.control, name: "size" });
  const [checked, setChecked] = useState<{ amountCents: number; reason: string } | null>(null);
  const submitButton = useRef<HTMLButtonElement>(null);

  return (
    <form
      noValidate
      method="post"
      onSubmit={form.handleSubmit(setChecked)}
      className="flex flex-col gap-6"
    >
      {ruleCents !== null && (
        <p>{ruleCents === 0 ? t("ruleNothing") : t(isStillBooked ? "ruleNow" : "rule", { amount: money(ruleCents) })}</p>
      )}
      <FieldGroup legend={t("size")} className="flex flex-col">
        <ChoiceField type="radio" value="full" label={t("full", { amount: money(leftCents) })} {...form.register("size")} />
        <ChoiceField type="radio" value="part" label={t("part")} {...form.register("size")} />
      </FieldGroup>
      {size === "part" && <TextField label={t("amount", { currency })} inputMode="decimal" {...field("amount")} />}
      <TextareaField label={t("reason")} hint={t("reasonHint")} rows={3} maxLength={300} {...field("reason")} />
      <Button ref={submitButton} type="submit" className="self-start">
        {t("continue")}
      </Button>
      <AlertDialog open={checked !== null} onOpenChange={(isOpen) => !isOpen && setChecked(null)}>
        <AlertDialogContent
          title={t("ask.title", { owner: ownerName, amount: money(checked?.amountCents ?? 0) })}
          body={t("ask.body")}
          cancelLabel={t("ask.cancel")}
          confirm={
            <Button type="button" onClick={() => checked && onRefund(checked.amountCents, checked.reason)}>
              {t("confirm")}
            </Button>
          }
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            submitButton.current?.focus();
          }}
        />
      </AlertDialog>
    </form>
  );
}
