"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/shared/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/shared/native-select";
import { SPECIES } from "@repo/core";
import { createPet, updatePet } from "@/lib/actions/owner";
import { fromKg } from "@repo/core/owner/logic";
import { BREEDS } from "@repo/core/owner/places";
import { petSchema } from "@repo/core/owner/schemas";
import type { Pet } from "@/lib/owner/types";
import { Choices } from "@/components/shared/choices";
import { aria, Field } from "@/components/shared/field";
import { PhotoField } from "@/components/shared/photo-field";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";

export type PetValues = z.input<typeof petSchema>;

export function PetForm({ pet, unit, submitLabel, pending, onSubmit }: { pet?: Pet; unit: "kg" | "lb"; submitLabel: string; pending: boolean; onSubmit: (pet: PetValues, photo: string | null) => void }) {
  const t = useTranslations("owner.pets");
  const [photo, setPhoto] = useState(pet?.photo_path ?? null);
  const { register, control, handleSubmit, formState: { errors } } = useForm<PetValues>({
    resolver: zodResolver(petSchema, undefined, { raw: true }),
    defaultValues: {
      name: pet?.name ?? "", species: pet?.species, breed: pet?.breed ?? "", sex: pet?.sex ?? "unknown",
      neutered: pet?.neutered == null ? "unknown" : pet.neutered ? "yes" : "no", birth: "date", dob: pet?.dob ?? "", age_years: "", age_months: "",
      weight: pet?.weight_kg ? String(fromKg(pet.weight_kg, unit)) : "", weight_unit: unit, microchip: pet?.microchip ?? "",
    },
  });
  const [name, species, birth] = useWatch({ control, name: ["name", "species", "birth"] });

  return (
    <form noValidate onSubmit={handleSubmit((values) => onSubmit(values, photo))} className="@container grid gap-6">
      <div className="grid gap-6 @3xl:grid-cols-2 @3xl:items-start @3xl:gap-x-8 @6xl:grid-cols-3">
        <PhotoField label={t("photo")} name={name} photo={photo} onChange={setPhoto} />
        <Field id="name" label={t("name")} error={errors.name?.message}>
          <Input {...aria("name", errors.name)} {...register("name")} autoComplete="off" />
        </Field>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field id="species" label={t("species_label")} error={errors.species?.message}>
            <NativeSelect {...aria("species", errors.species)} {...register("species")}>
              <option value="">{t("choose")}</option>
              {SPECIES.map((s) => <option key={s} value={s}>{t(`species.${s}`)}</option>)}
            </NativeSelect>
          </Field>
          <Field id="breed" label={t("breed")} hint={t("breed_hint")} error={errors.breed?.message}>
            <Input {...aria("breed", errors.breed)} {...register("breed")} list="breeds" autoComplete="off" />
            <datalist id="breeds">{BREEDS[species]?.map((b) => <option key={b} value={b} />)}</datalist>
          </Field>
        </div>
        <Controller control={control} name="sex" render={({ field }) => (
          <Choices legend={t("sex")} name="sex" value={field.value} onChange={field.onChange} options={(["female", "male", "unknown"] as const).map((v) => ({ value: v, label: t(`sex_${v}`) }))} />
        )} />
        <Controller control={control} name="neutered" render={({ field }) => (
          <Choices legend={t("neutered")} name="neutered" value={field.value} onChange={field.onChange} options={(["yes", "no", "unknown"] as const).map((v) => ({ value: v, label: t(`neutered_${v}`) }))} />
        )} />
        <div className="grid gap-3">
          <Controller control={control} name="birth" render={({ field }) => (
            <Choices legend={t("birth")} name="birth" value={field.value} onChange={field.onChange} options={[{ value: "date", label: t("birth_date") }, { value: "age", label: t("birth_age") }]} />
          )} />
          {birth === "date" ? (
            <Field id="dob" label={t("dob")} error={errors.dob?.message}>
              <Input {...aria("dob", errors.dob)} {...register("dob")} type="date" className="max-w-52" />
            </Field>
          ) : (
            <div className="flex gap-3">
              <Field id="age_years" label={t("years")} error={errors.age_years?.message}>
                <Input {...aria("age_years", errors.age_years)} {...register("age_years")} inputMode="numeric" className="max-w-28" />
              </Field>
              <Field id="age_months" label={t("months")}>
                <Input {...aria("age_months")} {...register("age_months")} inputMode="numeric" className="max-w-28" />
              </Field>
            </div>
          )}
        </div>
        <div className="flex items-start gap-3">
          <Field id="weight" label={t("weight")} error={errors.weight?.message} className="flex-1">
            <Input {...aria("weight", errors.weight)} {...register("weight")} inputMode="decimal" />
          </Field>
          <Field id="weight_unit" label={t("unit")} className="w-24">
            <NativeSelect {...aria("weight_unit")} {...register("weight_unit")}>
              <option value="lb">{t("lb")}</option>
              <option value="kg">{t("kg")}</option>
            </NativeSelect>
          </Field>
        </div>
        <Field id="microchip" label={t("microchip")} hint={t("microchip_hint")} error={errors.microchip?.message}>
          <Input {...aria("microchip", errors.microchip)} {...register("microchip")} inputMode="numeric" autoComplete="off" />
        </Field>
      </div>
      <Button type="submit" className="@3xl:justify-self-start" disabled={pending}>{pending ? t("saving") : submitLabel}</Button>
    </form>
  );
}

export function NewPet({ unit }: { unit: "kg" | "lb" }) {
  const t = useTranslations("owner.pets");
  const router = useRouter();
  const { run, pending, error } = useRun();
  return (
    <div className="grid gap-3">
      <PetForm unit={unit} submitLabel={t("save_new")} pending={pending} onSubmit={(pet, photo) => run(() => createPet(pet, photo), ({ id }) => router.push(`/app/pets/${id}`))} />
      <ActionError error={error} />
    </div>
  );
}

/** Opens from the words "Edit details" or from the picture. */
export function EditPet({ pet, unit, trigger }: { pet: Pet; unit: "kg" | "lb"; trigger: ReactNode }) {
  const t = useTranslations("owner.pets");
  const [open, setOpen] = useState(false);
  const { run, pending, error } = useRun();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={t("edit")} className="max-w-4xl">
        <PetForm pet={pet} unit={unit} submitLabel={t("save_changes")} pending={pending} onSubmit={(values, photo) => run(() => updatePet(pet.id, values, photo), () => setOpen(false), t("saved"))} />
        <ActionError error={error} />
      </DialogContent>
    </Dialog>
  );
}
