"use client";

import { useTranslations } from "next-intl";
import { FieldGroup, SelectField, TextField } from "@/components/shared/form-fields";
import { LICENSE_REGIONS } from "@/lib/clinic/regions";
import { ItemList } from "./item-list";
import type { useFields } from "./setup-form";

type LicenseFieldName = `licenses.${number}.${"region" | "number" | "expiresOn"}`;
type FieldProps = ReturnType<ReturnType<typeof useFields>>;

export const NEW_LICENSE = { region: "", number: "", expiresOn: "" };

/** The licenses part of the invite and staff profile forms. */
export function LicensesField({
  items,
  field,
  onAdd,
  onRemove,
}: {
  items: { key: string }[];
  field: (name: LicenseFieldName, options?: { deps: "licenses" }) => Omit<FieldProps, "name">;
  onAdd: () => void;
  onRemove: (index: number) => void;
}) {
  const t = useTranslations();
  return (
    <FieldGroup legend={t("setup.staff.licenses")} hint={t("setup.staff.licensesAbout")}>
      <ItemList
        items={items}
        title={(number) => t("setup.staff.licenseItem", { number })}
        removeLabel={(number) => t("setup.staff.removeLicense", { number })}
        addLabel={t("setup.staff.addLicense")}
        emptyText={t("setup.staff.noLicenses")}
        onAdd={onAdd}
        onRemove={onRemove}
      >
        {(index) => (
          <div className="grid items-start gap-6 md:grid-cols-3">
            <SelectField label={t("setup.staff.region")} {...field(`licenses.${index}.region`, { deps: "licenses" })}>
              <option value="">{t("common.choose")}</option>
              {LICENSE_REGIONS.map((code) => (
                <option key={code} value={code}>
                  {t(`regions.${code}`)}
                </option>
              ))}
            </SelectField>
            <TextField label={t("setup.staff.licenseNumber")} {...field(`licenses.${index}.number`)} />
            <TextField label={t("setup.staff.expiresOn")} type="date" {...field(`licenses.${index}.expiresOn`)} />
          </div>
        )}
      </ItemList>
    </FieldGroup>
  );
}
