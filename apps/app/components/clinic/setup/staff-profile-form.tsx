"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useFieldArray, useForm } from "react-hook-form";
import { ChoiceField, FieldGroup, SelectField, TextareaField, TextField } from "@/components/shared/form-fields";
import { ROLES } from "@/lib/auth/roles";
import type { StaffMember } from "@/lib/clinic/data";
import { CREDENTIALS, LANGUAGES, SPECIES, staffProfileSchema } from "@/lib/clinic/setup-schemas";
import { ImageField } from "./image-field";
import { LicenseBadge } from "./license-badge";
import { LicensesField, NEW_LICENSE } from "./licenses-field";
import { SetupForm, useFields } from "./setup-form";

export function StaffProfileForm({
  member,
  today,
  canManage,
  isSelf,
}: {
  member: StaffMember;
  today: string;
  canManage: boolean;
  isSelf: boolean;
}) {
  const t = useTranslations();
  const { fullName, role, credentials, licenses, species, languages, bio, showOnPage } = member;
  const form = useForm({
    resolver: zodResolver(staffProfileSchema),
    defaultValues: { fullName, role, credentials: credentials ?? "", licenses, species, languages, bio, showOnPage },
  });
  const field = useFields(form);
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "licenses", keyName: "key" });

  return (
    <SetupForm form={form}>
      <ImageField label={t("setup.staff.photo")} />
      <div className="grid items-start gap-6 md:grid-cols-2">
        <TextField label={t("setup.staff.fullName")} autoComplete={isSelf ? "name" : "off"} {...field("fullName")} />
        {canManage && !isSelf ? (
          <SelectField label={t("setup.staff.role")} {...field("role")}>
            {ROLES.map((option) => (
              <option key={option} value={option}>
                {t(`roles.${option}`)}
              </option>
            ))}
          </SelectField>
        ) : (
          <dl className="flex flex-col gap-2">
            <dt className="text-sm font-medium">{t("setup.staff.role")}</dt>
            <dd>{t(`roles.${role}`)}</dd>
            <dd className="text-sm text-muted-foreground">
              {t(canManage ? "setup.staff.ownRole" : "setup.staff.managedByAdmin")}
            </dd>
          </dl>
        )}
        {canManage ? (
          <SelectField label={t("setup.staff.credentials")} {...field("credentials")}>
            <option value="">{t("setup.staff.noCredentials")}</option>
            {CREDENTIALS.map((option) => (
              <option key={option} value={option}>
                {t(`setup.staff.credentialNames.${option}`)}
              </option>
            ))}
          </SelectField>
        ) : (
          <dl className="flex flex-col gap-2">
            <dt className="text-sm font-medium">{t("setup.staff.credentials")}</dt>
            <dd>{t(credentials ? `setup.staff.credentialNames.${credentials}` : "setup.staff.noCredentials")}</dd>
          </dl>
        )}
      </div>

      {canManage ? (
        <LicensesField items={fields} field={field} onAdd={() => append(NEW_LICENSE)} onRemove={remove} />
      ) : (
        <section aria-labelledby="licenses-title" className="flex flex-col gap-2">
          <h2 id="licenses-title" className="text-sm font-medium">
            {t("setup.staff.licenses")}
          </h2>
          {licenses.length === 0 && <p className="text-sm text-muted-foreground">{t("setup.staff.noLicenses")}</p>}
          <ul className="flex flex-wrap gap-2">
            {licenses.map((license) => (
              <li key={license.region}>
                <LicenseBadge license={license} today={today} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <FieldGroup legend={t("setup.staff.species")} className="grid grid-cols-2 gap-x-4 md:grid-cols-4">
        {SPECIES.map((option) => (
          <ChoiceField
            key={option}
            type="checkbox"
            value={option}
            defaultChecked={species.includes(option)}
            label={t(`species.${option}`)}
            {...form.register("species")}
          />
        ))}
      </FieldGroup>
      <FieldGroup legend={t("setup.staff.languages")} className="grid grid-cols-2 gap-x-4 md:grid-cols-4">
        {LANGUAGES.map((option) => (
          <ChoiceField
            key={option}
            type="checkbox"
            value={option}
            defaultChecked={languages.includes(option)}
            label={t(`languages.${option}`)}
            {...form.register("languages")}
          />
        ))}
      </FieldGroup>
      <TextareaField label={t("setup.staff.bio")} hint={t("setup.staff.bioHint")} isOptional rows={4} {...field("bio")} />
      <ChoiceField
        type="checkbox"
        defaultChecked={showOnPage}
        label={t("setup.staff.showOnPage")}
        {...form.register("showOnPage")}
      />
    </SetupForm>
  );
}
