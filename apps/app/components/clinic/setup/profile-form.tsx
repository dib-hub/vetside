"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";
import { SelectField, TextField } from "@/components/shared/form-fields";
import type { Clinic } from "@/lib/clinic/data";
import { formatPhone } from "@/lib/clinic/phone";
import { COUNTRIES, type Country, subdivisionsOf } from "@/lib/clinic/regions";
import { clinicProfileSchema } from "@/lib/clinic/setup-schemas";
import type { Option } from "../filter";
import { ImageField } from "./image-field";
import { SetupForm, useFields } from "./setup-form";

export function ProfileForm({ clinic, timeZones }: { clinic: Clinic; timeZones: Record<Country, Option[]> }) {
  const t = useTranslations();
  const { name, slug, country, subdivision, timezone, phone, email } = clinic;
  const form = useForm({
    resolver: zodResolver(clinicProfileSchema),
    defaultValues: { name, slug, country, subdivision, timezone, phone: formatPhone(phone), email },
  });
  const field = useFields(form);
  const [chosenCountry, chosenSlug] = useWatch({ control: form.control, name: ["country", "slug"] });
  const subdivisions = subdivisionsOf(chosenCountry);

  // The old state and time zone do not exist in the new country.
  function clearRegion(next: string) {
    const zones = COUNTRIES.filter((code) => code === next).flatMap((code) => timeZones[code]);
    form.setValue("subdivision", "");
    form.setValue("timezone", zones.length === 1 ? (zones[0]?.id ?? "") : "");
    form.clearErrors(["subdivision", "timezone"]);
  }

  return (
    <SetupForm form={form} step="clinic-profile">
      <ImageField label={t("setup.profile.logo")} />
      <div className="grid gap-6 md:grid-cols-2">
        <TextField label={t("setup.profile.name")} autoComplete="organization" {...field("name")} />
        <TextField
          label={t("setup.profile.slug")}
          hint={t("setup.profile.slugHint", { slug: chosenSlug })}
          spellCheck={false}
          autoCapitalize="none"
          {...field("slug")}
        />
        <SelectField
          label={t("setup.profile.country")}
          hint={t("setup.profile.regionHint")}
          {...field("country", { onChange: (event) => clearRegion(event.target.value) })}
        >
          {COUNTRIES.map((code) => (
            <option key={code} value={code}>
              {t(`regions.${code}`)}
            </option>
          ))}
        </SelectField>
        {subdivisions.length > 0 && (
          <SelectField key={chosenCountry} label={t("setup.profile.subdivision")} {...field("subdivision")}>
            <option value="">{t("common.choose")}</option>
            {subdivisions.map((code) => (
              <option key={code} value={code}>
                {t(`regions.${code}`)}
              </option>
            ))}
          </SelectField>
        )}
        <SelectField key={`${chosenCountry}-zone`} label={t("setup.profile.timezone")} {...field("timezone")}>
          <option value="">{t("common.choose")}</option>
          {timeZones[chosenCountry].map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
        <TextField label={t("setup.profile.phone")} type="tel" autoComplete="tel" {...field("phone")} />
        <TextField label={t("setup.profile.email")} type="email" autoComplete="email" {...field("email")} />
      </div>
    </SetupForm>
  );
}
