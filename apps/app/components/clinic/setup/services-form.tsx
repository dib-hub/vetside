"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useFieldArray, useForm } from "react-hook-form";
import { SelectField, TextField } from "@/components/shared/form-fields";
import type { Service } from "@/lib/clinic/data";
import { fromCents } from "@/lib/clinic/money";
import { SERVICE_MODES, servicesSchema } from "@/lib/clinic/setup-schemas";
import { ItemList } from "./item-list";
import { SetupForm, useFields, useListError } from "./setup-form";

export function ServicesForm({ services, currency }: { services: Service[]; currency: string }) {
  const t = useTranslations("setup.services");
  const tMode = useTranslations("visitMode");
  const form = useForm({
    resolver: zodResolver(servicesSchema),
    defaultValues: {
      services: services.map(({ id, name, mode, durationMin, priceCents, depositCents, bufferMin }) => ({
        id,
        name,
        mode,
        durationMin: String(durationMin),
        priceCents: fromCents(priceCents),
        depositCents: fromCents(depositCents),
        bufferMin: String(bufferMin),
      })),
    },
  });
  const field = useFields(form);
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "services", keyName: "key" });

  return (
    <SetupForm form={form} step="services">
      <ItemList
        items={fields}
        title={(number) => t("item", { number })}
        removeLabel={(number) => t("remove", { number })}
        addLabel={t("add")}
        emptyText={t("empty")}
        error={useListError(form, "services")}
        onAdd={() =>
          append({
            id: crypto.randomUUID(),
            name: "",
            mode: "in_person",
            durationMin: "30",
            priceCents: "",
            depositCents: "0.00",
            bufferMin: "0",
          })
        }
        onRemove={remove}
      >
        {(index) => (
          <div className="grid grid-cols-2 items-start gap-4 md:gap-6 lg:grid-cols-4">
            <div className="col-span-2">
              <TextField label={t("name")} {...field(`services.${index}.name`)} />
            </div>
            <div className="col-span-2">
              <SelectField label={t("mode")} {...field(`services.${index}.mode`)}>
                {SERVICE_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {tMode(mode)}
                  </option>
                ))}
              </SelectField>
            </div>
            <TextField label={t("duration")} inputMode="numeric" {...field(`services.${index}.durationMin`)} />
            <TextField label={t("buffer")} inputMode="numeric" {...field(`services.${index}.bufferMin`)} />
            <TextField
              label={t("price", { currency })}
              inputMode="decimal"
              {...field(`services.${index}.priceCents`, { deps: `services.${index}.depositCents` })}
            />
            <TextField label={t("deposit", { currency })} inputMode="decimal" {...field(`services.${index}.depositCents`)} />
          </div>
        )}
      </ItemList>
    </SetupForm>
  );
}
