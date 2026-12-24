"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/shared/button";
import { Input } from "@/components/ui/input";
import { finishClinicStep, saveConsents, saveFirstPet, saveHousehold, saveLocation } from "@/lib/actions/owner";
import { CONSENT_KINDS, consentsSchema, householdSchema, locationSchema } from "@repo/core/owner/schemas";
import type { z } from "zod";
import type { ConsentKind, Viewer } from "@/lib/owner/types";
import { ClinicSearch } from "./clinic-search";
import { Page } from "@/components/owner/page";
import { CheckRow } from "@/components/shared/check-row";
import { aria, Field } from "@/components/shared/field";
import { ActionError } from "@/components/shared/problem";
import { PetForm } from "./pet-form";
import { RegionFields } from "./region-fields";
import { useRun } from "@/components/shared/use-run";

const STEPS = ["you", "household", "pet", "clinic", "consent"] as const;

/** Each step is saved on the server, so leaving and coming back continues where the owner stopped. */
export function Onboarding({ viewer, linked }: { viewer: Viewer; linked: boolean }) {
  const t = useTranslations("owner.onboarding");
  const step = viewer.onboarding_step;
  const router = useRouter();
  const { run, pending, error } = useRun();

  const bodies: Record<(typeof STEPS)[number], ReactNode> = {
    you: <You viewer={viewer} pending={pending} onNext={(place) => run(() => saveLocation(place, Intl.DateTimeFormat().resolvedOptions().timeZone))} />,
    household: <Household viewer={viewer} pending={pending} onNext={(household) => run(() => saveHousehold(household))} />,
    pet: <PetForm unit={viewer.profile.weight_unit} submitLabel={t("next")} pending={pending} onSubmit={(pet, photo) => run(() => saveFirstPet(pet, photo))} />,
    clinic: (
      <div className="grid gap-4">
        <ClinicSearch onLinked={() => run(finishClinicStep)} />
        <Button variant={linked ? "default" : "outline"} disabled={pending} onClick={() => run(finishClinicStep)}>{t(linked ? "next" : "skip_clinic")}</Button>
      </div>
    ),
    consent: <Consent pending={pending} linked={linked} onNext={(kinds) => run(() => saveConsents(kinds), () => router.push("/app"))} />,
  };
  const name = STEPS[step - 1];

  return (
    <Page narrow title={t(`${name}_title`)} intro={t(`${name}_intro`)}>
      <div className="grid gap-2">
        <p className="text-sm text-muted-foreground">{t("progress", { step, total: STEPS.length })}</p>
        <div aria-hidden className="flex gap-2">{STEPS.map((s, i) => <span key={s} className={`h-1 flex-1 rounded-full ${i < step ? "bg-primary" : "bg-border"}`} />)}</div>
      </div>
      {bodies[name]}
      <ActionError error={error} />
    </Page>
  );
}

function You({ viewer, pending, onNext }: { viewer: Viewer; pending: boolean; onNext: (place: z.input<typeof locationSchema>) => void }) {
  const t = useTranslations("owner.onboarding");
  const { register, control, handleSubmit, formState: { errors } } = useForm<z.input<typeof locationSchema>>({
    resolver: zodResolver(locationSchema, undefined, { raw: true }),
    defaultValues: { full_name: viewer.profile.full_name, country: viewer.profile.country, subdivision: viewer.profile.subdivision ?? "" },
  });
  const country = useWatch({ control, name: "country" });
  return (
    <form noValidate className="grid gap-6" onSubmit={handleSubmit(onNext)}>
      <Field id="full_name" label={t("your_name")} error={errors.full_name?.message}><Input {...aria("full_name", errors.full_name)} {...register("full_name")} autoComplete="name" /></Field>
      <RegionFields country={country} countryProps={register("country")} regionProps={register("subdivision")} error={errors.subdivision} />
      <Button type="submit" disabled={pending}>{t("next")}</Button>
    </form>
  );
}

function Household({ viewer, pending, onNext }: { viewer: Viewer; pending: boolean; onNext: (household: z.input<typeof householdSchema>) => void }) {
  const t = useTranslations("owner.onboarding");
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(householdSchema), defaultValues: { household_name: viewer.household_name } });
  return (
    <form noValidate className="grid gap-6" onSubmit={handleSubmit(onNext)}>
      <Field id="household_name" label={t("household_name")} hint={t("household_hint")} error={errors.household_name?.message}>
        <Input {...aria("household_name", errors.household_name)} {...register("household_name")} autoComplete="off" />
      </Field>
      <Button type="submit" disabled={pending}>{t("next")}</Button>
    </form>
  );
}

function Consent({ pending, linked, onNext }: { pending: boolean; linked: boolean; onNext: (kinds: ConsentKind[]) => void }) {
  const t = useTranslations("owner.onboarding");
  const [given, setGiven] = useState<ConsentKind[]>([]);
  const asked = CONSENT_KINDS.filter((c) => linked || c !== "records_share");
  const ready = consentsSchema.safeParse(given).success;
  return (
    <div className="grid gap-4">
      {asked.map((c) => (
        <CheckRow key={c} checked={given.includes(c)} onChange={(e) => setGiven(e.target.checked ? [...given, c] : given.filter((x) => x !== c))} className="rounded-3xl bg-card p-6">
          <span><span className="block font-medium">{t(`${c}_label`)}</span><span className="block text-sm text-muted-foreground">{t(`${c}_note`)}</span></span>
        </CheckRow>
      ))}
      <Button disabled={pending || !ready} onClick={() => onNext(given)}>{t("finish")}</Button>
      {!ready && <p className="text-sm text-muted-foreground">{t("consent_needed")}</p>}
    </div>
  );
}
