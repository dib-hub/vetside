"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";
import { SelectField } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import { IMPORT_FIELDS, type ImportField } from "@/lib/clinic/import";
import { type ImportMapping, importMappingSchema } from "@/lib/clinic/setup-schemas";
import { ImportHeading } from "./import-heading";
import { useFields } from "./setup-form";

const OWNER_FIELDS = ["ownerName", "ownerLastName", "email", "phone"] as const;
const PET_FIELDS = ["petName", "species", "breed", "sex", "bornOn"] as const;
const OPTIONAL_FIELDS: readonly ImportField[] = ["ownerLastName", "breed", "sex", "bornOn", "weight", "microchip"];

export function ImportColumns({
  fileName,
  rows: [header, firstRow, ...otherRows],
  mapping,
  onBack,
  onCheck,
}: {
  fileName: string;
  rows: string[][];
  mapping: ImportMapping;
  onBack: () => void;
  onCheck: (mapping: ImportMapping) => void;
}) {
  const t = useTranslations();
  const form = useForm({ resolver: zodResolver(importMappingSchema), defaultValues: mapping });
  const field = useFields(form);
  const chosen = useWatch({ control: form.control });

  const columnField = (name: ImportField) => {
    const example = firstRow[Number(chosen[name] || NaN)]?.trim();
    return (
      <SelectField
        key={name}
        label={t(`imports.fields.${name}`)}
        isOptional={OPTIONAL_FIELDS.includes(name)}
        hint={example && t("imports.columns.example", { value: example })}
        // Two fields can share one mistake, such as the same column chosen twice.
        {...field(name, { deps: [...IMPORT_FIELDS] })}
      >
        <option value="">{t("imports.columns.notInFile")}</option>
        {header.map((title, index) => (
          <option key={index} value={index}>
            {title.trim() || t("imports.columns.unnamed", { number: index + 1 })}
          </option>
        ))}
      </SelectField>
    );
  };

  return (
    <section aria-labelledby="import-title">
      <form noValidate method="post" onSubmit={form.handleSubmit(onCheck)} className="flex flex-col gap-8">
        <ImportHeading
          step={2}
          title={t("imports.columns.title")}
          about={t("imports.columns.about", { file: fileName, count: otherRows.length + 1 })}
        />
        <fieldset className="min-w-0">
          <legend className="mb-4 font-medium">{t("imports.columns.owner")}</legend>
          <div className="grid items-start gap-6 md:grid-cols-2">{OWNER_FIELDS.map(columnField)}</div>
        </fieldset>
        <fieldset className="min-w-0">
          <legend className="mb-4 font-medium">{t("imports.columns.pet")}</legend>
          <div className="grid items-start gap-6 md:grid-cols-2">
            {PET_FIELDS.map(columnField)}
            {chosen.bornOn && (
              <SelectField label={t("imports.columns.dateOrder")} {...field("dateOrder")}>
                {(["mdy", "dmy"] as const).map((order) => (
                  <option key={order} value={order}>
                    {t(`imports.columns.dateOrders.${order}`)}
                  </option>
                ))}
              </SelectField>
            )}
            {columnField("weight")}
            {chosen.weight && (
              <SelectField label={t("imports.columns.weightUnit")} {...field("weightUnit")}>
                {(["kg", "lb"] as const).map((unit) => (
                  <option key={unit} value={unit}>
                    {t(`imports.columns.weightUnits.${unit}`)}
                  </option>
                ))}
              </SelectField>
            )}
            {columnField("microchip")}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-3">
          <Button type="submit">{t("imports.columns.check")}</Button>
          <Button type="button" variant="outline" onClick={onBack}>
            {t("imports.columns.otherFile")}
          </Button>
        </div>
      </form>
    </section>
  );
}
