"use client";

import { startTransition, useOptimistic } from "react";
import { useTranslations } from "next-intl";
import { NativeSelect } from "@/components/shared/native-select";
import { setPetClinic } from "@/lib/actions/owner";
import type { Clinic, Pet } from "@/lib/owner/types";
import { aria, Field } from "@/components/shared/field";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";

/** Which of the linked clinics looks after this pet. Saves on every choice. */
export function PetClinic({ pet, clinics }: { pet: Pick<Pet, "id" | "name" | "clinic_id">; clinics: Pick<Clinic, "id" | "name" | "city">[] }) {
  const t = useTranslations("owner.pets");
  const { run, error } = useRun();
  const [chosen, change] = useOptimistic(pet.clinic_id ?? "", (_, next: string) => next);
  return (
    <div className="grid gap-2">
      <Field id="pet-clinic" label={t("pet_clinic", { name: pet.name })} hint={t("pet_clinic_hint")}>
        <NativeSelect
          {...aria("pet-clinic")}
          value={chosen}
          onChange={(e) => {
            const next = e.target.value;
            startTransition(() => { change(next); run(() => setPetClinic(pet.id, next), undefined, t("saved")); });
          }}
        >
          <option value="" disabled>{t("choose")}</option>
          {clinics.map((c) => <option key={c.id} value={c.id}>{c.name}, {c.city}</option>)}
        </NativeSelect>
      </Field>
      <ActionError error={error} />
    </div>
  );
}
