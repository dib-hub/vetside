"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, StethoscopeIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import type { z } from "zod";
import { SelectField, TextField } from "@/components/shared/form-fields";
import { StateMessage } from "@/components/shared/state-message";
import { AlertDialog, AlertDialogContent } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { AvailabilityRule } from "@/lib/clinic/data";
import { AVAILABILITY_MODES, availabilitySchema } from "@/lib/clinic/setup-schemas";
import { Filter, type Option, useUrlFilters } from "../filter";
import { useAvailability } from "../schedule-context";
import { RemoveButton } from "../setup/item-list";
import { type Form, SetupForm, useFields } from "../setup/setup-form";

const VET_ID = "hours-vet";

/** The hours each vet can be booked in, the same every week. */
export function WeeklyHours({
  availability: saved,
  vets,
  locations,
}: {
  availability: AvailabilityRule[];
  vets: Option[];
  locations: Option[];
}) {
  const t = useTranslations("availability");
  const tCalendar = useTranslations("calendar");
  const [filters, setFilters] = useUrlFilters();
  const [availability, setAvailability] = useAvailability(saved);
  const [hasChanges, setHasChanges] = useState(false);
  const [nextVetId, setNextVetId] = useState("");
  const vet = vets.find(({ id }) => id === filters.get("vet")) ?? vets.at(0);

  if (!vet) {
    return (
      <StateMessage icon={StethoscopeIcon} heading="h2" title={tCalendar("noVets.title")} body={tCalendar("noVets.body")}>
        <Button asChild>
          <Link href="/clinic/calendar">{t("back")}</Link>
        </Button>
      </StateMessage>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Filter
        id={VET_ID}
        label={tCalendar("vet")}
        options={vets}
        value={vet.id}
        onChange={(next) => (hasChanges ? setNextVetId(next) : setFilters({ vet: next }))}
      />
      <AlertDialog open={nextVetId !== ""} onOpenChange={(isOpen) => !isOpen && setNextVetId("")}>
        <AlertDialogContent
          title={t("unsaved.title")}
          body={t("unsaved.body", { vet: vet.name })}
          cancelLabel={t("unsaved.keep")}
          confirm={
            <Button variant="destructive" onClick={() => setFilters({ vet: nextVetId })}>
              <Trash2Icon aria-hidden strokeWidth={1.5} />
              {t("unsaved.discard")}
            </Button>
          }
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            document.getElementById(VET_ID)?.focus();
          }}
        />
      </AlertDialog>
      <HoursForm
        key={vet.id}
        rules={availability.filter(({ vetId }) => vetId === vet.id)}
        locations={locations}
        onChanges={setHasChanges}
        onSave={(rules) =>
          setAvailability([
            ...availability.filter(({ vetId }) => vetId !== vet.id),
            ...rules.map((rule) => ({ ...rule, vetId: vet.id })),
          ])
        }
      />
    </div>
  );
}

function HoursForm({
  rules,
  locations,
  onChanges,
  onSave,
}: {
  rules: AvailabilityRule[];
  locations: Option[];
  onChanges: (hasChanges: boolean) => void;
  onSave: (rules: Omit<AvailabilityRule, "vetId">[]) => void;
}) {
  const form = useForm({
    resolver: zodResolver(availabilitySchema),
    defaultValues: {
      days: Array.from({ length: 7 }, (_, weekday) => ({
        hours: rules
          .filter((rule) => rule.weekday === weekday)
          .sort((a, b) => a.from.localeCompare(b.from))
          .map(({ id, from, to, mode, locationId }) => ({ id, from, to, mode, locationId })),
      })),
    },
  });
  const { isDirty } = form.formState;
  useEffect(() => {
    onChanges(isDirty);
    return () => onChanges(false);
  }, [isDirty, onChanges]);

  return (
    <SetupForm form={form} onSave={({ days }) => onSave(days.flatMap(({ hours }, weekday) => hours.map((rule) => ({ ...rule, weekday }))))}>
      <div className="divide-y divide-border border-t border-border">
        {Array.from({ length: 7 }, (_, weekday) => (
          <DayRules key={weekday} form={form} weekday={weekday} locations={locations} />
        ))}
      </div>
    </SetupForm>
  );
}

function DayRules({
  form,
  weekday,
  locations,
}: {
  form: Form<z.input<typeof availabilitySchema>, z.output<typeof availabilitySchema>>;
  weekday: number;
  locations: Option[];
}) {
  const t = useTranslations("availability");
  const format = useFormatter();
  const addButton = useRef<HTMLButtonElement>(null);
  const field = useFields(form);
  const list = `days.${weekday}.hours` as const;
  const { fields, append, remove } = useFieldArray({ control: form.control, name: list, keyName: "key" });
  // January 4, 2027 is a Monday.
  const day = format.dateTime(new Date(Date.UTC(2027, 0, 4 + weekday)), { weekday: "long", timeZone: "UTC" });

  return (
    <fieldset className="grid min-w-0 gap-x-6 gap-y-3 py-4 lg:grid-cols-[7rem_minmax(0,1fr)]">
      <legend className="sr-only">{day}</legend>
      <p aria-hidden className="font-medium lg:pt-2.5">
        {day}
      </p>
      <div className="flex min-w-0 flex-col items-start gap-4">
        {fields.length === 0 && <p className="text-sm text-muted-foreground lg:pt-3">{t("dayOff")}</p>}
        {fields.map(({ key }, index) => {
          const name = `${list}.${index}` as const;
          const item = t("item", { day, number: index + 1 });
          return (
            <div
              key={key}
              role="group"
              aria-label={item}
              className="grid w-full grid-cols-2 items-start gap-4 md:grid-cols-[8.5rem_8.5rem_minmax(0,1fr)_minmax(0,1fr)_auto]"
            >
              <TextField label={t("from")} type="time" {...field(`${name}.from`, { deps: list })} />
              <TextField label={t("to")} type="time" {...field(`${name}.to`, { deps: list })} />
              <SelectField label={t("mode")} {...field(`${name}.mode`)}>
                {AVAILABILITY_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {t(`modes.${mode}`)}
                  </option>
                ))}
              </SelectField>
              <SelectField label={t("location")} {...field(`${name}.locationId`)}>
                {locations.map(({ id, name: location }) => (
                  <option key={id} value={id}>
                    {location}
                  </option>
                ))}
              </SelectField>
              <div className="md:pt-7">
                <RemoveButton
                  item={item}
                  label={t("remove", { day, number: index + 1 })}
                  addButton={addButton}
                  onRemove={() => remove(index)}
                />
              </div>
            </div>
          );
        })}
        <Button
          ref={addButton}
          variant="outline"
          type="button"
          aria-label={t("addTo", { day })}
          onClick={() =>
            append({ id: crypto.randomUUID(), from: "", to: "", mode: "any", locationId: locations.at(0)?.id ?? "" })
          }
        >
          <PlusIcon aria-hidden strokeWidth={1.5} />
          {t("add")}
        </Button>
      </div>
    </fieldset>
  );
}
