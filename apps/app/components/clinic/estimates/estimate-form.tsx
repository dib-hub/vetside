"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, SendIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { FieldError, SelectField, TextField } from "@/components/shared/form-fields";
import { AlertDialog, AlertDialogContent } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Clinic, Estimate, Service } from "@/lib/clinic/data";
import { estimateTotal } from "@/lib/clinic/estimates";
import { fromCents, toCents } from "@/lib/clinic/money";
import { estimateSchema } from "@/lib/clinic/setup-schemas";
import { ItemList } from "../setup/item-list";
import { useFields, useListError } from "../setup/setup-form";
import { PaymentPlans } from "./payment-plans";
import { useMoney } from "../use-money";

type Draft = Pick<Estimate, "lines" | "depositCents">;

/** The lines and the deposit of an estimate that was not sent yet. */
export function EstimateForm({
  estimate,
  services,
  planLinks,
  onSave,
  onSend,
}: {
  estimate: Draft & Pick<Estimate, "ownerName" | "currency">;
  services: Service[];
  planLinks: Clinic["settings"]["paymentPlanLinks"];
  onSave: (draft: Draft) => void;
  /** Left out for people who may only draft. */
  onSend?: (draft: Draft) => void;
}) {
  const t = useTranslations("estimates");
  const tSetup = useTranslations("setup");
  const money = useMoney();
  const { ownerName, currency } = estimate;
  const form = useForm({
    resolver: zodResolver(estimateSchema),
    shouldFocusError: false,
    defaultValues: {
      lines: estimate.lines.map(({ priceCents, quantity, ...line }) => ({
        ...line,
        quantity: String(quantity),
        price: fromCents(priceCents),
      })),
      deposit: estimate.depositCents > 0 ? fromCents(estimate.depositCents) : "",
    },
  });
  const field = useFields(form);
  const linesError = useListError(form, "lines");
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "lines", keyName: "key" });
  const { isDirty, errors, submitCount } = form.formState;
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [checked, setChecked] = useState<Draft | null>(null);
  const [wasSaved, setWasSaved] = useState(false);
  const formElement = useRef<HTMLFormElement>(null);
  const sendButton = useRef<HTMLButtonElement>(null);

  // The form library would go to the deposit first, because the lines are added after it.
  useEffect(() => {
    formElement.current?.querySelector<HTMLElement>("[aria-invalid]")?.focus();
  }, [submitCount]);

  // What is typed so far. A quantity or price that cannot be read yet counts as 0.
  const typed = (useWatch({ control: form.control, name: "lines" }) ?? []).map(({ quantity, price }) => ({
    quantity: /^\d+$/.test(quantity.trim()) ? Number(quantity) : 0,
    priceCents: toCents(price) ?? 0,
  }));

  const addLine = (description = "", price = "") => append({ id: crypto.randomUUID(), description, quantity: "1", price });

  const toDraft = ({ lines, deposit }: ReturnType<typeof estimateSchema.parse>): Draft => ({
    lines: lines.map(({ price, ...line }) => ({ ...line, priceCents: price })),
    depositCents: deposit,
  });

  return (
    <form
      ref={formElement}
      noValidate
      method="post"
      onSubmit={form.handleSubmit((data) => {
        onSave(toDraft(data));
        form.reset(form.getValues(), { keepValues: true });
        setWasSaved(true);
      })}
      className="flex flex-col gap-8"
    >
      <section aria-labelledby="estimate-lines-title" className="flex flex-col gap-4">
        <h2 id="estimate-lines-title" className="font-display text-xl">
          {t("form.lines")}
        </h2>
        <ItemList
          items={fields}
          title={(number) => t("form.line", { number })}
          removeLabel={(number) => t("form.removeLine", { number })}
          addLabel={t("form.addLine")}
          emptyText={t("form.empty")}
          error={linesError}
          onAdd={() => addLine()}
          onRemove={remove}
        >
          {(index) => {
            const name = `lines.${index}` as const;
            return (
              <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-[minmax(0,1fr)_6rem_10rem]">
                <div className="col-span-2 sm:col-span-1">
                  <TextField label={t("form.description")} maxLength={150} {...field(`${name}.description`)} />
                </div>
                <TextField
                  label={t("form.quantity")}
                  inputMode="numeric"
                  {...field(`${name}.quantity`, { deps: "deposit" })}
                />
                <TextField
                  label={t("form.price", { currency })}
                  inputMode="decimal"
                  {...field(`${name}.price`, { deps: "deposit" })}
                />
                <p className="col-span-full text-right text-sm text-muted-foreground tabular-nums">
                  {t("form.lineTotal", { amount: money(estimateTotal(typed.slice(index, index + 1)), currency) })}
                </p>
              </div>
            );
          }}
        </ItemList>
        {services.length > 0 && (
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-80">
              <SelectField
                label={t("form.service")}
                value={serviceId}
                onChange={(event) => setServiceId(event.target.value)}
              >
                {services.map(({ id, name, priceCents }) => (
                  <option key={id} value={id}>
                    {t("form.serviceOption", { name, price: money(priceCents, currency) })}
                  </option>
                ))}
              </SelectField>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                const service = services.find(({ id }) => id === serviceId);
                if (service) addLine(service.name, fromCents(service.priceCents));
              }}
              type="button"
            >
              <PlusIcon aria-hidden strokeWidth={1.5} />
              {t("form.addService")}
            </Button>
          </div>
        )}
      </section>

      <div className="flex flex-col gap-6 border-t border-border pt-6">
        <p className="flex items-baseline justify-between gap-4 text-xl font-medium">
          {t("total")}
          <span className="tabular-nums">{money(estimateTotal(typed), currency)}</span>
        </p>
        <div className="sm:max-w-80">
          <TextField
            label={t("form.deposit", { currency })}
            hint={t("form.depositHint")}
            isOptional
            inputMode="decimal"
            {...field("deposit")}
          />
        </div>
        <PaymentPlans links={planLinks} ownerName={ownerName} />
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
        {onSend && (
          <Button ref={sendButton} type="button" onClick={() => void form.handleSubmit((data) => setChecked(toDraft(data)))()}>
            <SendIcon aria-hidden strokeWidth={1.5} />
            {t("form.send")}
          </Button>
        )}
        <Button type="submit" variant={onSend ? "outline" : "default"}>
          {t("form.save")}
        </Button>
        <p role="status" className="text-sm">
          {wasSaved && !isDirty && t("form.saved")}
        </p>
        {Object.keys(errors).length > 0 && <FieldError>{tSetup("invalid")}</FieldError>}
        {!onSend && <p className="w-full text-sm text-muted-foreground">{t("form.vetSends")}</p>}
      </div>
      <AlertDialog open={checked !== null} onOpenChange={(isOpen) => !isOpen && setChecked(null)}>
        <AlertDialogContent
          title={t("form.confirm.title", { owner: ownerName })}
          body={t(checked?.depositCents ? "form.confirm.body" : "form.confirm.bodyNoDeposit", {
            owner: ownerName,
            total: money(estimateTotal(checked?.lines ?? []), currency),
            deposit: money(checked?.depositCents ?? 0, currency),
          })}
          cancelLabel={t("form.confirm.cancel")}
          confirm={
            <Button type="button" onClick={() => checked && onSend?.(checked)}>
              <SendIcon aria-hidden strokeWidth={1.5} />
              {t("form.confirm.send")}
            </Button>
          }
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            sendButton.current?.focus();
          }}
        />
      </AlertDialog>
    </form>
  );
}
