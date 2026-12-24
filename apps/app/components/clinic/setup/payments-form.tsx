"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useFieldArray, useForm } from "react-hook-form";
import { ChoiceField, FieldGroup, SelectField, TextField } from "@/components/shared/form-fields";
import { StatusBadge, STRIPE_TONE } from "@/components/shared/status-badge";
import type { Clinic } from "@/lib/clinic/data";
import { COLLECT, LATE_CANCEL_REFUNDS, paymentsSchema } from "@/lib/clinic/setup-schemas";
import { ItemList } from "./item-list";
import { SetupForm, useFields } from "./setup-form";

export function PaymentsForm({ settings }: { settings: Clinic["settings"] }) {
  const t = useTranslations("setup.payments");
  const { stripeStatus, collect, cancellationCutoffHours, lateCancelRefund, paymentPlanLinks } = settings;
  const form = useForm({
    resolver: zodResolver(paymentsSchema),
    defaultValues: {
      collect,
      cancellationCutoffHours: String(cancellationCutoffHours),
      lateCancelRefund,
      paymentPlanLinks,
    },
  });
  const field = useFields(form);
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "paymentPlanLinks", keyName: "key" });

  return (
    <SetupForm form={form} step="payments">
      <section aria-labelledby="stripe-title" className="flex flex-col gap-2">
        <h2 id="stripe-title" className="text-sm font-medium">
          {t("stripe")}
        </h2>
        <StatusBadge tone={STRIPE_TONE[stripeStatus]}>{t(`stripeStatus.${stripeStatus}`)}</StatusBadge>
        <p className="text-sm text-muted-foreground">{t(`stripeAbout.${stripeStatus}`)}</p>
      </section>
      <FieldGroup legend={t("collect")}>
        {COLLECT.map((option) => (
          <ChoiceField
            key={option}
            type="radio"
            value={option}
            defaultChecked={option === collect}
            label={t(`collectOptions.${option}`)}
            {...form.register("collect")}
          />
        ))}
      </FieldGroup>
      <div className="grid gap-6 md:grid-cols-2">
        <TextField
          label={t("cutoff")}
          hint={t("cutoffHint")}
          inputMode="numeric"
          {...field("cancellationCutoffHours")}
        />
        <SelectField label={t("refund")} {...field("lateCancelRefund")}>
          {LATE_CANCEL_REFUNDS.map((option) => (
            <option key={option} value={option}>
              {t(`refundOptions.${option}`)}
            </option>
          ))}
        </SelectField>
      </div>
      <FieldGroup legend={t("links")} hint={t("linksAbout")}>
        <ItemList
          items={fields}
          title={(number) => t("linkItem", { number })}
          removeLabel={(number) => t("removeLink", { number })}
          addLabel={t("addLink")}
          emptyText={t("noLinks")}
          onAdd={() => append({ name: "", url: "https://" })}
          onRemove={remove}
        >
          {(index) => (
            <div className="grid gap-6 md:grid-cols-2">
              <TextField label={t("linkName")} {...field(`paymentPlanLinks.${index}.name`)} />
              <TextField label={t("linkUrl")} type="url" {...field(`paymentPlanLinks.${index}.url`)} />
            </div>
          )}
        </ItemList>
      </FieldGroup>
    </SetupForm>
  );
}
