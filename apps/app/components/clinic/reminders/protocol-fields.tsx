import { useTranslations } from "next-intl";
import { useWatch } from "react-hook-form";
import { ChoiceField, FieldError, FieldGroup, SelectField, TextField } from "@/components/shared/form-fields";
import { CHANNELS } from "@/lib/clinic/notifications";
import type { ReminderData } from "@/lib/clinic/reminder-data";
import { TRIGGERS } from "@/lib/clinic/reminders";
import { type protocolFormSchema, SPECIES } from "@/lib/clinic/setup-schemas";
import type { z } from "zod";
import { type Form, useFields, useListError } from "../setup/setup-form";
import type { ProtocolValues } from "./protocol-editor";

export type ProtocolFormState = Form<ProtocolValues, z.output<typeof protocolFormSchema>>;

export function ProtocolFields({
  form,
  pets,
  services,
  templates,
}: Pick<ReminderData, "pets" | "services" | "templates"> & { form: ProtocolFormState }) {
  const t = useTranslations();
  const field = useFields(form);
  const speciesError = useListError(form, "species");
  const channelError = useListError(form, "channels");
  const trigger = useWatch({ control: form.control, name: "trigger" });
  const { species, channels, trigger: savedTrigger } = form.formState.defaultValues ?? {};

  const onRecord = pets.flatMap(({ vaccines }) => vaccines.map(({ name }) => name));
  // The one it has stays a choice when no pet has it any more.
  const chosen = savedTrigger?.kind === "after_vaccine" && savedTrigger.vaccine ? [savedTrigger.vaccine] : [];
  // shortcut: vaccines are matched by the name on record, replace this with a fixed list when records have one.
  const vaccines = [...new Set([...onRecord, ...chosen])].sort();

  return (
    <>
      <TextField label={t("reminders.form.name")} hint={t("reminders.form.nameHint")} maxLength={100} {...field("name")} />
      <FieldGroup legend={t("reminders.form.species")} className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-x-4 md:grid-cols-4 xl:grid-cols-3">
          {SPECIES.map((option) => (
            <ChoiceField
              key={option}
              type="checkbox"
              value={option}
              defaultChecked={species?.includes(option)}
              label={t(`species.${option}`)}
              {...form.register("species")}
            />
          ))}
        </div>
        {speciesError && <FieldError>{speciesError}</FieldError>}
      </FieldGroup>
      <FieldGroup legend={t("reminders.form.age")} hint={t("reminders.form.ageHint")} className="grid grid-cols-2 items-start gap-4">
        <TextField label={t("reminders.form.minAge")} inputMode="numeric" {...field("minAgeMonths")} />
        <TextField label={t("reminders.form.maxAge")} inputMode="numeric" {...field("maxAgeMonths")} />
      </FieldGroup>
      <div className="flex flex-col gap-4">
        <FieldGroup legend={t("reminders.form.trigger")} className="grid sm:grid-cols-2">
          {TRIGGERS.map((option) => (
            <ChoiceField
              key={option}
              type="radio"
              value={option}
              defaultChecked={savedTrigger?.kind === option}
              label={t(`reminders.form.triggers.${option}`)}
              {...form.register("trigger.kind")}
            />
          ))}
        </FieldGroup>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          {trigger.kind === "after_vaccine" && (
            <SelectField label={t("reminders.form.vaccine")} {...field("trigger.vaccine")}>
              <option value="">{t("common.choose")}</option>
              {vaccines.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SelectField>
          )}
          {trigger.kind === "after_visit" && (
            <SelectField label={t("reminders.form.service")} {...field("trigger.serviceId")}>
              <option value="">{t("common.choose")}</option>
              {services.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </SelectField>
          )}
          {(trigger.kind === "after_vaccine" || trigger.kind === "after_visit") && (
            <TextField label={t("reminders.form.daysAfter")} inputMode="numeric" {...field("trigger.days")} />
          )}
          {trigger.kind === "every_days" && (
            <TextField
              label={t("reminders.form.everyDays")}
              hint={t("reminders.form.everyDaysHint")}
              inputMode="numeric"
              {...field("trigger.days")}
            />
          )}
          {trigger.kind === "at_age" && (
            <TextField label={t("reminders.form.months")} inputMode="numeric" {...field("trigger.months")} />
          )}
        </div>
      </div>
      <FieldGroup legend={t("reminders.form.channels")} className="flex flex-col gap-2">
        <div className="grid sm:grid-cols-3">
          {CHANNELS.map((option) => (
            <ChoiceField
              key={option}
              type="checkbox"
              value={option}
              defaultChecked={channels?.includes(option)}
              label={t(`reminders.channels.${option}`)}
              {...form.register("channels")}
            />
          ))}
        </div>
        {channelError && <FieldError>{channelError}</FieldError>}
      </FieldGroup>
      <SelectField label={t("reminders.form.template")} {...field("templateId")}>
        <option value="">{t("common.choose")}</option>
        {templates.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
    </>
  );
}
