"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/shared/button";
import { Input } from "@/components/ui/input";
import { inviteMember, removeMember } from "@/lib/actions/owner";
import { inviteSchema } from "@repo/core/owner/schemas";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Choices } from "@/components/shared/choices";
import { aria, Field } from "@/components/shared/field";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";

export function InviteMember() {
  const t = useTranslations("owner.household");
  const { run, pending, error } = useRun();
  const { register, control, handleSubmit, reset, formState: { errors, isSubmitSuccessful } } = useForm<z.input<typeof inviteSchema>>({
    resolver: zodResolver(inviteSchema, undefined, { raw: true }),
    defaultValues: { email: "", role: "co_owner", expires_at: "" },
  });
  const role = useWatch({ control, name: "role" });
  return (
    <Panel>
      <form noValidate className="grid gap-6" onSubmit={handleSubmit((v) => run(() => inviteMember(v), () => reset(undefined, { keepIsSubmitSuccessful: true })))}>
        <Field id="invite-email" label={t("email")} error={errors.email?.message}><Input type="email" autoComplete="off" {...aria("invite-email", errors.email)} {...register("email")} /></Field>
        <Controller control={control} name="role" render={({ field }) => (
          <Choices legend={t("role")} name="role" stacked value={field.value} onChange={field.onChange} options={(["co_owner", "sitter"] as const).map((r) => ({ value: r, label: t(`role_${r}`), note: t(`role_${r}_note`) }))} />
        )} />
        {role === "sitter" && <Field id="expires_at" label={t("last_day")} error={errors.expires_at?.message}><Input type="date" className="max-w-52" {...aria("expires_at", errors.expires_at)} {...register("expires_at")} /></Field>}
        <ActionError error={error} />
        <Button type="submit" className="sm:justify-self-start" disabled={pending}>{t("send_invite")}</Button>
        <p role="status" className="text-sm text-muted-foreground">{isSubmitSuccessful && !pending && !error && t("invited")}</p>
      </form>
    </Panel>
  );
}

export function RemoveMember({ id, name }: { id: string; name: string }) {
  const t = useTranslations("owner.household");
  return <ConfirmButton label={<>{t("remove")}<span className="sr-only"> {name}</span></>} title={t("remove_title", { name })} body={t("remove_body")} confirm={t("remove")} action={() => removeMember(id)} />;
}
