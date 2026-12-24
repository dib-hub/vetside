"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { ChoiceField, FieldError, FieldGroup, Input, TextField } from "@/components/shared/form-fields";
import type { Clinic } from "@/lib/clinic/data";
import { formatPhone } from "@/lib/clinic/phone";
import { locationsSchema } from "@/lib/clinic/setup-schemas";
import { ItemList } from "./item-list";
import { type Form, SetupForm, useFields, useListError } from "./setup-form";

const NEW_HOURS = [true, true, true, true, true, false, false].map((isOpen) => ({ isOpen, from: "09:00", to: "17:00" }));

export function LocationsForm({ locations }: { locations: Clinic["locations"] }) {
  const t = useTranslations("setup.locations");
  const form = useForm({
    resolver: zodResolver(locationsSchema),
    defaultValues: { locations: locations.map((location) => ({ ...location, phone: formatPhone(location.phone) })) },
  });
  const field = useFields(form);
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "locations", keyName: "key" });

  return (
    <SetupForm form={form} step="locations">
      <ItemList
        items={fields}
        title={(number) => t("item", { number })}
        removeLabel={(number) => t("remove", { number })}
        addLabel={t("add")}
        emptyText={t("empty")}
        error={useListError(form, "locations")}
        onAdd={() => append({ id: crypto.randomUUID(), name: "", address: "", phone: "", hours: NEW_HOURS })}
        onRemove={remove}
      >
        {(index) => (
          <div className="flex flex-col gap-6">
            <div className="grid gap-6 md:grid-cols-2">
              <TextField label={t("name")} {...field(`locations.${index}.name`)} />
              <TextField label={t("phone")} type="tel" {...field(`locations.${index}.phone`)} />
              <div className="md:col-span-2">
                <TextField label={t("address")} {...field(`locations.${index}.address`)} />
              </div>
            </div>
            <FieldGroup legend={t("hours")} className="flex flex-col">
              {NEW_HOURS.map((_, day) => (
                <DayHours key={day} form={form} day={day} name={`locations.${index}.hours.${day}`} />
              ))}
            </FieldGroup>
          </div>
        )}
      </ItemList>
    </SetupForm>
  );
}

function DayHours({
  form,
  day,
  name,
}: {
  form: Form<z.input<typeof locationsSchema>, z.output<typeof locationsSchema>>;
  day: number;
  name: `locations.${number}.hours.${number}`;
}) {
  const t = useTranslations("setup.locations");
  const format = useFormatter();
  const errorId = useId();
  const isOpen = useWatch({ control: form.control, name: `${name}.isOpen` });
  // January 4, 2027 is a Monday.
  const weekday = format.dateTime(new Date(Date.UTC(2027, 0, 4 + day)), { weekday: "long", timeZone: "UTC" });
  const { error, ...to } = useFields(form)(`${name}.to`);
  const invalid = error ? ({ "aria-invalid": true, "aria-describedby": errorId } as const) : {};

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border py-3 last:border-0 sm:py-2">
      <ChoiceField
        type="checkbox"
        label={weekday}
        className="w-36"
        defaultChecked={isOpen}
        {...form.register(`${name}.isOpen`, { deps: `${name}.to` })}
      />
      {isOpen ? (
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Input
            type="time"
            aria-label={t("from", { day: weekday })}
            className="px-2 sm:w-36"
            defaultValue={form.getValues(`${name}.from`)}
            {...invalid}
            {...form.register(`${name}.from`, { deps: `${name}.to` })}
          />
          <span aria-hidden>{t("until")}</span>
          <Input type="time" aria-label={t("to", { day: weekday })} className="px-2 sm:w-36" {...invalid} {...to} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t("closed")}</p>
      )}
      {error && (
        <div className="w-full">
          <FieldError id={errorId}>{error}</FieldError>
        </div>
      )}
    </div>
  );
}
