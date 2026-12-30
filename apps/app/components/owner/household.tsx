"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/shared/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { inviteMember, removeMember, resendInvite, updateMember } from "@/lib/actions/owner";
import { dayKey } from "@repo/core/owner/logic";
import { inviteSchema } from "@repo/core/owner/schemas";
import type { Member } from "@/lib/owner/types";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Choices } from "@/components/shared/choices";
import { aria, Field } from "@/components/shared/field";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";
import { SendAgain } from "./send-again";

export const InviteMember = () => <Panel><MemberForm /></Panel>;

/** Invites someone new, or changes what `member` may do and until when. */
function MemberForm({ member, tz = "UTC", onSaved }: { member?: Member; tz?: string; onSaved?: () => void }) {
  const t = useTranslations("owner.household");
  const { run, pending, error } = useRun();
  const { register, control, handleSubmit, reset, formState: { errors, isSubmitSuccessful } } = useForm<z.input<typeof inviteSchema>>({
    resolver: zodResolver(inviteSchema, undefined, { raw: true }),
    defaultValues: { email: member?.email ?? "", role: member?.role === "sitter" ? "sitter" : "co_owner", expires_at: member?.expires_at ? dayKey(member.expires_at, tz) : "" },
  });
  const role = useWatch({ control, name: "role" });
  const id = (name: string) => (member ? `member-${name}` : name);
  return (
    <form noValidate className="grid gap-6" onSubmit={handleSubmit((v) => member
      ? run(() => updateMember(member.id, v), onSaved, t("saved"))
      : run(() => inviteMember(v), () => reset(undefined, { keepIsSubmitSuccessful: true })))}
    >
      {!member && <Field id="invite-email" label={t("email")} error={errors.email?.message}><Input type="email" autoComplete="off" {...aria("invite-email", errors.email)} {...register("email")} /></Field>}
      <Controller control={control} name="role" render={({ field }) => (
        <Choices legend={t("role")} name={id("role")} stacked value={field.value} onChange={field.onChange} options={(["co_owner", "sitter"] as const).map((r) => ({ value: r, label: t(`role_${r}`), note: t(`role_${r}_note`) }))} />
      )} />
      {role === "sitter" && <Field id={id("expires_at")} label={t("last_day")} error={errors.expires_at?.message}><Input type="date" className="max-w-52" {...aria(id("expires_at"), errors.expires_at)} {...register("expires_at")} /></Field>}
      <ActionError error={error} />
      <Button type="submit" className="sm:justify-self-start" disabled={pending}>{t(member ? "save" : "send_invite")}</Button>
      {!member && <p role="status" className="text-sm text-muted-foreground">{isSubmitSuccessful && !pending && !error && t("invited")}</p>}
    </form>
  );
}

export function EditMember({ member, tz }: { member: Member; tz: string }) {
  const t = useTranslations("owner.household");
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline">{t("edit")}<span className="sr-only"> {member.name}</span></Button></DialogTrigger>
      <DialogContent title={t("edit_title", { name: member.name })}><MemberForm member={member} tz={tz} onSaved={() => setOpen(false)} /></DialogContent>
    </Dialog>
  );
}

export const ResendInvite = ({ id, name }: { id: string; name: string }) => <SendAgain to={name} action={() => resendInvite(id)} />;

export function RemoveMember({ id, name, pending }: { id: string; name: string; pending: boolean }) {
  const t = useTranslations("owner.household");
  const label = t(pending ? "cancel_invite" : "remove");
  return <ConfirmButton label={<>{label}<span className="sr-only"> {name}</span></>} title={t(pending ? "cancel_invite_title" : "remove_title", { name })} body={t(pending ? "cancel_invite_body" : "remove_body")} confirm={label} action={() => removeMember(id)} />;
}
