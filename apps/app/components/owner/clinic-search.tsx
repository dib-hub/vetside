"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { Input } from "@/components/ui/input";
import { inviteClinic, linkClinic, searchClinics } from "@/lib/actions/owner";
import { email as emailSchema } from "@repo/core/owner/schemas";
import { aria, Field } from "@/components/shared/field";
import { List, ListRow } from "@/components/shared/list";
import { ActionError } from "@/components/shared/problem";
import { focusFirstProblem, useRun } from "@/components/shared/use-run";

/** Find a clinic by name, city or invite code, or invite one that is not here yet. */
export function ClinicSearch({ onLinked }: { onLinked?: () => void }) {
  const t = useTranslations("owner.clinics");
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ id: string; name: string; city: string }[] | null>(null);
  const [inviting, setInviting] = useState(false);
  const [invited, setInvited] = useState(false);
  const [invite, setInvite] = useState({ name: "", email: "" });
  const [tried, setTried] = useState(false);
  const { run, pending, error } = useRun();
  const inviteEmail = emailSchema.safeParse(invite.email);

  return (
    <div className="grid gap-4">
      {/* Onboarding asks about sharing in its next step. */}
      {!onLinked && <p className="text-sm text-muted-foreground">{t("sharing_note")}</p>}
      <form role="search" className="grid gap-2" onSubmit={(e) => { e.preventDefault(); run(() => searchClinics(text), setFound); }}>
        <Field id="clinic-search" label={t("search")} hint={t("search_hint")}>
          <div className="flex gap-2">
            <Input {...aria("clinic-search")} type="search" value={text} onChange={(e) => setText(e.target.value)} />
            <Button type="submit" variant="outline" disabled={pending || !text.trim()}>{t("find")}</Button>
          </div>
        </Field>
      </form>
      <div role="status">{found?.length === 0 && <p className="text-muted-foreground">{t("none_found")}</p>}</div>
      {found && found.length > 0 && (
        <List>
          {found.map((c) => (
            <ListRow key={c.id} className="flex-nowrap">
              <span><span className="block font-medium">{c.name}</span><span className="block text-sm text-muted-foreground">{c.city}</span></span>
              <Button disabled={pending} onClick={() => run(() => linkClinic(c.id), () => { setFound(null); setText(""); onLinked?.(); })}>{t("link")}<span className="sr-only"> {c.name}</span></Button>
            </ListRow>
          ))}
        </List>
      )}
      {invited ? (
        <p role="status" className="font-medium">{t("invited", { name: invite.name })}</p>
      ) : inviting ? (
        <form noValidate className="grid gap-4 rounded-3xl bg-card p-6" onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          focusFirstProblem(e.currentTarget);
          if (invite.name.trim() && inviteEmail.success) run(() => inviteClinic(invite.name.trim(), inviteEmail.data), () => setInvited(true));
        }}>
          <Field id="invite-name" label={t("clinic_name")} error={tried && !invite.name.trim() ? "required" : undefined}>
            <Input {...aria("invite-name", tried && !invite.name.trim())} value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} />
          </Field>
          <Field id="invite-email" label={t("clinic_email")} error={tried && !inviteEmail.success ? "email" : undefined}>
            <Input {...aria("invite-email", tried && !inviteEmail.success)} type="email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} />
          </Field>
          <p className="rounded-lg bg-muted p-3 text-sm whitespace-pre-line">{t("invite_preview", { name: invite.name || t("your_clinic") })}</p>
          <Button type="submit" disabled={pending}>{t("send_invite")}</Button>
        </form>
      ) : (
        <Button variant="link" size="flush" className="justify-self-start" onClick={() => setInviting(true)}>{t("not_here")}</Button>
      )}
      <ActionError error={error} />
    </div>
  );
}
