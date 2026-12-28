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
import { ConfirmButton } from "@/components/shared/confirm-button";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";

export function Insurance({ petId, insurance }: { petId: string; insurance: Pet["insurance"] }) {
  const t = useTranslations("owner.pets");
  const common = useTranslations("shared.common");
  const [editing, setEditing] = useState(false);
  const { run, pending, error } = useRun();
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(insuranceSchema), defaultValues: { provider: "", policy_number: "" } });
  // Starts from what is saved each time, not from what was typed and left last time.
  const edit = () => { reset(insurance ?? { provider: "", policy_number: "" }); setEditing(true); };

  if (!editing)
    return (
      <div className="grid content-start justify-items-start gap-4">
        <div>
          <p className="text-lg font-semibold">{insurance?.provider ?? t("no_insurance")}</p>
          {insurance && <p className="text-muted-foreground tabular-nums">{t("policy", { number: insurance.policy_number })}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={edit}>{t(insurance ? "change" : "add_insurance")}</Button>
          {insurance && <ConfirmButton variant="ghost" label={t("remove_insurance")} title={t("remove_insurance_title")} body={t("remove_insurance_body")} confirm={common("remove")} action={() => saveInsurance(petId, null)} />}
        </div>
      </div>
    );
  return (
    <div>
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((v) => run(() => saveInsurance(petId, v), () => setEditing(false), t("saved")))}>
        <Field id="provider" label={t("provider")} error={errors.provider?.message}><Input {...aria("provider", errors.provider)} {...register("provider")} /></Field>
        <Field id="policy" label={t("policy_number")} error={errors.policy_number?.message}><Input {...aria("policy", errors.policy_number)} {...register("policy_number")} /></Field>
        <ActionError error={error} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>{pending ? t("saving") : t("save_changes")}</Button>
          <Button variant="outline" disabled={pending} onClick={() => setEditing(false)}>{common("go_back")}</Button>
        </div>
      </form>
    </div>
  );
}
