"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { householdSchema } from "@repo/core/owner/schemas";
import { Button } from "@/components/shared/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { renameHousehold } from "@/lib/actions/owner";
import { aria, Field } from "@/components/shared/field";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";

export function EditHouseholdName({ name }: { name: string }) {
  const t = useTranslations("owner.household");
  const [open, setOpen] = useState(false);
  const { run, pending, error } = useRun();
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(householdSchema), defaultValues: { household_name: name } });
  return (
    <Dialog open={open} onOpenChange={(next) => { reset({ household_name: name }); setOpen(next); }}>
      <DialogTrigger asChild><Button variant="outline">{t("edit_name")}</Button></DialogTrigger>
      <DialogContent title={t("edit_name")}>
        <form noValidate className="grid gap-6" onSubmit={handleSubmit((v) => run(() => renameHousehold(v), () => setOpen(false), t("saved")))}>
          <Field id="household_name" label={t("name")} error={errors.household_name?.message}>
            <Input {...aria("household_name", errors.household_name)} {...register("household_name")} autoComplete="off" />
          </Field>
          <ActionError error={error} />
          <Button type="submit" className="sm:justify-self-start" disabled={pending}>{t("save")}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
