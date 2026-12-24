"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { Button } from "@/components/shared/button";
import { Input } from "@/components/ui/input";
import { saveInsurance } from "@/lib/actions/owner";
import { insuranceSchema } from "@repo/core/owner/schemas";
import type { Pet } from "@/lib/owner/types";
import { aria, Field } from "@/components/shared/field";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";

export function Insurance({ petId, insurance }: { petId: string; insurance: Pet["insurance"] }) {
  const t = useTranslations("owner.pets");
  const [editing, setEditing] = useState(false);
  const { run, pending, error } = useRun();
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(insuranceSchema), defaultValues: insurance ?? { provider: "", policy_number: "" } });

  if (!editing)
    return (
      <div className="grid content-start justify-items-start gap-4">
        <div>
          <p className="text-lg font-semibold">{insurance?.provider ?? t("no_insurance")}</p>
          {insurance && <p className="text-muted-foreground tabular-nums">{t("policy", { number: insurance.policy_number })}</p>}
        </div>
        <Button variant="outline" onClick={() => setEditing(true)}>{t(insurance ? "change" : "add_insurance")}</Button>
      </div>
    );
  return (
    <div>
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((v) => run(() => saveInsurance(petId, v), () => setEditing(false), t("saved")))}>
        <Field id="provider" label={t("provider")} error={errors.provider?.message}><Input {...aria("provider", errors.provider)} {...register("provider")} /></Field>
        <Field id="policy" label={t("policy_number")} error={errors.policy_number?.message}><Input {...aria("policy", errors.policy_number)} {...register("policy_number")} /></Field>
        <ActionError error={error} />
        <Button type="submit" disabled={pending}>{pending ? t("saving") : t("save_changes")}</Button>
      </form>
    </div>
  );
}
