"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { useController, useForm, useWatch } from "react-hook-form";
import { SelectField, TextareaField, TextField } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import type { AvailabilityRule, Clinic, Service, TimeOff, Visit } from "@/lib/clinic/data";
import { addDays, dateInZone } from "@/lib/clinic/dates";
import type { PatientSummary } from "@/lib/clinic/patient-search";
import { freeSlots } from "@/lib/clinic/schedule";
import { bookingSchema, daySchema } from "@/lib/clinic/setup-schemas";
import type { Option } from "../filter";
import { useFields } from "../setup/setup-form";
import { PatientField } from "./patient-field";

const DAYS_SEARCHED = 60;

/** A place in the calendar. The time is on the clinic's clock, such as "09:30". */
export type Place = { date: string; vetId: string; time: string };

/** Books a visit, or moves one to another vet, day or time. */
export function VisitForm({
  moving,
  start,
  visits,
  availability,
  timeOff,
  services,
  vets,
  clinic,
  onSave,
}: {
  moving?: Visit;
  start: Place;
  visits: Visit[];
  availability: AvailabilityRule[];
  timeOff: TimeOff[];
  services: Service[];
  vets: Option[];
  clinic: Pick<Clinic, "now" | "timezone" | "locations">;
  onSave: (visit: Visit) => void;
}) {
  const t = useTranslations("calendar.form");
  const tCommon = useTranslations("common");
  const tMode = useTranslations("visitMode");
  const format = useFormatter();
  const [patient, setPatient] = useState<PatientSummary | null>(null);

  const form = useForm({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      patientId: moving?.patientId ?? "",
      serviceId: moving?.serviceId ?? "",
      ...start,
      reason: moving?.reason ?? "",
    },
  });
  const field = useFields(form);
  const patientId = useController({ control: form.control, name: "patientId" }).field;
  const { serviceId, vetId = "", date: typedDate, time = "" } = useWatch({ control: form.control });
  const date = daySchema.safeParse(typedDate).data ?? "";

  const today = dateInZone(clinic.now, clinic.timezone);
  const service = services.find(({ id }) => id === serviceId);
  const slotsOn = (day: string) =>
    service
      ? freeSlots({ date: day, vetId, service, movingVisitId: moving?.id, availability, visits, timeOff, services, clinic })
      : [];
  const slots = slotsOn(date);
  const slot = slots.find((option) => option.time === time);
  const canPickTime = Boolean(service && vetId && date);

  function findNextFreeDay() {
    const from = date < today ? today : date;
    for (let days = date < today ? 0 : 1; days <= DAYS_SEARCHED; days++) {
      const day = addDays(from, days);
      if (slotsOn(day).length > 0) return day;
    }
    return null;
  }
  const nextFreeDay = canPickTime && slots.length === 0 ? findNextFreeDay() : null;

  const isVideo = service?.mode === "video";
  const clock = (at: string, timeZone: string, timeZoneName?: "short") =>
    format.dateTime(new Date(at), { hour: "numeric", minute: "2-digit", timeZone, timeZoneName });
  const locationName = (id: string) => clinic.locations.find((location) => location.id === id)?.name ?? "";
  const hasSeveralLocations = new Set(slots.map(({ locationId }) => locationId)).size > 1;

  function timeHint() {
    if (!slot || !service) return undefined;
    if (!isVideo) return t("at", { location: locationName(slot.locationId) });
    const ownerZone = patient?.owner.timezone ?? moving?.ownerTimezone ?? clinic.timezone;
    return ownerZone === clinic.timezone ? undefined : t("ownerTime", { time: clock(slot.startsAt, ownerZone, "short") });
  }

  function timeError() {
    if (!canPickTime) return undefined;
    if (slots.length === 0) return t(nextFreeDay ? "fullDay" : "noFreeDay", { days: DAYS_SEARCHED });
    // The time stays when the day or the vet changes, but it may be taken there.
    if (time && !slot) return t("notFree", { time: clock(`${date}T${time}Z`, "UTC") });
    return field("time").error;
  }

  const save = form.handleSubmit(({ reason }) => {
    if (!slot || !service) {
      form.setError("time", { message: "time" }, { shouldFocus: true });
      return;
    }
    const { startsAt, endsAt, locationId } = slot;
    if (moving && moving.vetId === vetId && Date.parse(moving.startsAt) === Date.parse(startsAt)) {
      form.setError("time", { message: "samePlace" }, { shouldFocus: true });
      return;
    }
    const place = { startsAt, endsAt, locationId, vetId };
    if (moving) onSave({ ...moving, ...place });
    else if (patient) {
      onSave({
        id: crypto.randomUUID(),
        ...place,
        serviceId: service.id,
        mode: service.mode,
        // What the owner agrees to pay now, also when the clinic changes the service later.
        priceCents: service.priceCents,
        depositCents: service.depositCents,
        currency: service.currency,
        status: "booked",
        intakeStatus: "not_started",
        ownerSummaryStatus: null,
        patientId: patient.id,
        pet: { name: patient.name, species: patient.species, breed: patient.breed },
        ownerName: patient.owner.fullName,
        ownerTimezone: patient.owner.timezone,
        reason,
      });
    }
  });

  return (
    <form noValidate method="post" onSubmit={save} className="flex flex-col gap-6">
      {!moving && (
        <>
          <PatientField
            patient={patient}
            error={field("patientId").error}
            searchRef={patientId.ref}
            onChange={(next) => {
              setPatient(next);
              patientId.onChange(next?.id ?? "");
              if (next) form.setFocus("serviceId");
            }}
          />
          <SelectField label={t("service")} {...field("serviceId")}>
            <option value="">{tCommon("choose")}</option>
            {services.map(({ id, name, mode, durationMin }) => (
              <option key={id} value={id}>
                {t("serviceOption", { name, mode: tMode(mode), minutes: durationMin })}
              </option>
            ))}
          </SelectField>
        </>
      )}
      <SelectField label={t("vet")} {...field("vetId")}>
        <option value="">{tCommon("choose")}</option>
        {vets.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
      <TextField label={t("date")} type="date" min={today} {...field("date")} />

      <div className="flex flex-col items-start gap-3">
        <div className="w-full">
          <SelectField
            label={t("time")}
            {...field("time")}
            defaultValue={undefined}
            value={slot?.time ?? ""}
            disabled={!canPickTime}
            hint={canPickTime ? timeHint() : t("timeHint")}
            error={timeError()}
          >
            <option value="">{tCommon("choose")}</option>
            {slots.map(({ time: option, startsAt, locationId }) => {
              const label = clock(startsAt, clinic.timezone, isVideo ? "short" : undefined);
              return (
                <option key={startsAt} value={option}>
                  {hasSeveralLocations ? t("timeAt", { time: label, location: locationName(locationId) }) : label}
                </option>
              );
            })}
          </SelectField>
        </div>
        {nextFreeDay && (
          <Button
            variant="outline"
            type="button"
            onClick={() => {
              form.setValue("date", nextFreeDay);
              // This button goes once the day has free times.
              form.setFocus("time");
            }}
          >
            {t("nextFreeDay", {
              date: format.dateTime(new Date(nextFreeDay), { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }),
            })}
          </Button>
        )}
      </div>

      {!moving && <TextareaField label={t("reason")} rows={3} maxLength={2000} {...field("reason")} />}
      <div className="border-t border-border pt-6">
        <Button type="submit">{t(moving ? "move" : "book")}</Button>
      </div>
    </form>
  );
}
