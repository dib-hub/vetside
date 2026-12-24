"use client";

import { useLocale, useTranslations } from "next-intl";
import type { FieldError, UseFormRegisterReturn } from "react-hook-form";
import { COUNTRIES, REGIONS } from "@repo/core/owner/places";
import { aria, Field } from "@/components/shared/field";
import { NativeSelect } from "@/components/shared/native-select";

/** Country and state feed the rules engine, so both come from fixed lists. */
export function RegionFields({ country, countryProps, regionProps, error }: { country: string; countryProps: UseFormRegisterReturn; regionProps: UseFormRegisterReturn; error?: FieldError }) {
  const t = useTranslations("owner.region");
  const names = new Intl.DisplayNames([useLocale()], { type: "region" });
  const regions = REGIONS[country];
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <Field id="country" label={t("country")}>
        <NativeSelect {...aria("country")} {...countryProps}>{COUNTRIES.map((c) => <option key={c} value={c}>{names.of(c)}</option>)}</NativeSelect>
      </Field>
      {regions && (
        <Field id="subdivision" label={t("region")} error={error?.message}>
          <NativeSelect {...aria("subdivision", error)} {...regionProps}>
            <option value="">{t("choose")}</option>
            {regions.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
          </NativeSelect>
        </Field>
      )}
    </div>
  );
}
