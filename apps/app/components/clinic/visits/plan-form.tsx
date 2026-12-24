"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { SelectField, TextareaField, TextField } from "@/components/shared/form-fields";
import type { Plan } from "@/lib/clinic/data";
import { MEDICINE_CLASSES, planSchemaFor } from "@/lib/clinic/setup-schemas";
import type { PrescribingLimits } from "@/lib/clinic/visit-path";
import { ItemList } from "../setup/item-list";
import { SetupForm, useFields } from "../setup/setup-form";

/** The medicines, the next check and what the owner should watch for, held to the limits of the visit. */
export function PlanForm({
  plan,
  limits,
  visitDate,
  onChanges,
  onSave,
}: {
  plan: Plan | null;
  limits: PrescribingLimits;
  visitDate: string;
  onChanges: (hasChanges: boolean) => void;
  onSave: (plan: Omit<Plan, "visitId">) => void;
}) {
  const t = useTranslations("visit.plan");
  const tRules = useTranslations("rules");
  const tCommon = useTranslations("common");
  const form = useForm({
    resolver: zodResolver(planSchemaFor(limits, visitDate)),
    defaultValues: {
      medicines: (plan?.medicines ?? []).map((medicine) => ({
        ...medicine,
        durationDays: String(medicine.durationDays),
        refills: String(medicine.refills),
        drugClass: medicine.drugClass as string,
      })),
      nextCheckOn: plan?.nextCheckOn ?? "",
      watchFor: (plan?.watchFor ?? []).join("\n"),
    },
  });
  const field = useFields(form);
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "medicines", keyName: "key" });
  const { isDirty } = form.formState;
  const canPrescribe = limits === null || limits.isAllowed;
  const noPrescribing = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    onChanges(isDirty);
    return () => onChanges(false);
  }, [isDirty, onChanges]);

  // A stricter path can forbid what was fine before.
  useEffect(() => {
    if (form.getValues("medicines").length > 0) void form.trigger("medicines");
  }, [form, canPrescribe]);

  // Without prescribing there is no button to add one, which gets the focus after a medicine is removed.
  const count = fields.length;
  const lastCount = useRef(count);
  useEffect(() => {
    if (count < lastCount.current) noPrescribing.current?.focus();
    lastCount.current = count;
  }, [count]);

  return (
    <SetupForm
      form={form}
      isSecondary
      saveLabel={t("save")}
      onSave={({ medicines, nextCheckOn, watchFor }) => onSave({ medicines, nextCheckOn: nextCheckOn || null, watchFor })}
    >
      {!canPrescribe && (
        <p ref={noPrescribing} tabIndex={-1} className="max-w-prose text-sm outline-none">
          {t("noPrescribing")}
        </p>
      )}
      {(canPrescribe || count > 0) && (
        <ItemList
          items={fields}
          title={(number) => t("medicine", { number })}
          removeLabel={(number) => t("removeMedicine", { number })}
          addLabel={t("addMedicine")}
          emptyText={t("noMedicines")}
          onAdd={
            canPrescribe
              ? () =>
                  append({ id: crypto.randomUUID(), name: "", dose: "", frequency: "", durationDays: "", refills: "0", drugClass: "" })
              : undefined
          }
          onRemove={remove}
        >
          {(index) => {
            const name = `medicines.${index}` as const;
            return (
              <div className="grid items-start gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <TextField label={t("name")} hint={t("nameHint")} maxLength={100} {...field(`${name}.name`)} />
                </div>
                <TextField label={t("dose")} maxLength={200} {...field(`${name}.dose`)} />
                <TextField label={t("frequency")} maxLength={100} {...field(`${name}.frequency`)} />
                <TextField
                  label={t("durationDays")}
                  hint={limits?.isAllowed ? tRules("answers.days", { count: limits.maxSupplyDays }) : undefined}
                  inputMode="numeric"
                  {...field(`${name}.durationDays`)}
                />
                <TextField
                  label={t("refills")}
                  hint={limits?.isAllowed ? tRules("answers.refills", { count: limits.maxRefills }) : undefined}
                  inputMode="numeric"
                  {...field(`${name}.refills`)}
                />
                <div className="sm:col-span-2">
                  <SelectField label={t("drugClass")} {...field(`${name}.drugClass`)}>
                    <option value="">{tCommon("choose")}</option>
                    {MEDICINE_CLASSES.map((key) => (
                      <option key={key} value={key}>
                        {key === "none" ? t("otherClass") : tRules(`drugClasses.${key}`)}
                      </option>
                    ))}
                  </SelectField>
                </div>
              </div>
            );
          }}
        </ItemList>
      )}
      <TextField label={t("nextCheckOn")} type="date" isOptional className="sm:max-w-56" {...field("nextCheckOn")} />
      <TextareaField label={t("watchFor")} hint={t("watchForHint")} isOptional rows={3} maxLength={2000} {...field("watchFor")} />
    </SetupForm>
  );
}
