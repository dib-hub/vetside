"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { Input } from "@/components/ui/input";
import { getClinicInvite, inviteClinic, linkClinic, resendClinicInvite, searchClinics } from "@/lib/actions/owner";
import { fillBlanks } from "@/lib/admin/logic";
import { email as emailSchema } from "@repo/core/owner/schemas";
import type { ClinicInvite } from "@/lib/owner/types";
import { aria, Field } from "@/components/shared/field";
import { List, ListRow } from "@/components/shared/list";
import { ActionError } from "@/components/shared/problem";
import { When } from "@/components/shared/time";
import { focusFirstProblem, useRun } from "@/components/shared/use-run";
import { SendAgain } from "./send-again";

/** Find a clinic by name, city or invite code, or invite one that is not here yet. */
export function ClinicSearch({ invites, tz, onLinked }: { invites: ClinicInvite[]; tz: string; onLinked?: () => void }) {
  const t = useTranslations("owner.clinics");
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ id: string; name: string; city: string; linked: boolean }[] | null>(null);
  const [letter, setLetter] = useState<{ subject: string; body: string } | null>(null);
  const [invite, setInvite] = useState({ name: "", email: "" });
  const [tried, setTried] = useState(false);
  const { run, pending, error } = useRun();
  const fill = (text: string) => fillBlanks(text, { clinic_name: invite.name || t("your_clinic"), link: t("invite_link") });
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
              {c.linked ? (
                <span className="text-sm text-muted-foreground">{t("already_linked")}</span>
              ) : (
                <Button disabled={pending} onClick={() => run(() => linkClinic(c.id), () => { setFound(null); setText(""); onLinked?.(); }, t("linked", { name: c.name }))}>{t("link")}<span className="sr-only"> {c.name}</span></Button>
              )}
            </ListRow>
          ))}
        </List>
      )}
      {invites.length > 0 && (
        <List aria-label={t("invites")}>
          {invites.map((i) => (
            <ListRow key={i.id}>
              <div className="min-w-0">
                <p className="font-medium wrap-anywhere">{i.name}</p>
                <p className="text-sm wrap-anywhere text-muted-foreground">{i.email}. {t.rich("invited_on", { date: () => <When key="d" at={i.sent_at} tz={tz} /> })}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2"><SendAgain to={i.name} action={() => resendClinicInvite(i.id)} /></div>
            </ListRow>
          ))}
        </List>
      )}
      {letter ? (
        <form noValidate className="grid gap-4 rounded-3xl bg-card p-6" onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          focusFirstProblem(e.currentTarget);
          if (invite.name.trim() && inviteEmail.success) run(() => inviteClinic(invite.name.trim(), inviteEmail.data), () => { setLetter(null); setTried(false); setInvite({ name: "", email: "" }); }, t("invited", { name: invite.name.trim() }));
        }}>
          <Field id="invite-name" label={t("clinic_name")} error={tried && !invite.name.trim() ? "required" : undefined}>
            <Input {...aria("invite-name", tried && !invite.name.trim())} value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} />
          </Field>
          <Field id="invite-email" label={t("clinic_email")} error={tried && !inviteEmail.success ? "email" : undefined}>
            <Input {...aria("invite-email", tried && !inviteEmail.success)} type="email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} />
          </Field>
          <p className="rounded-lg bg-muted p-3 text-sm wrap-anywhere whitespace-pre-line"><strong className="font-semibold">{fill(letter.subject)}</strong>{`\n\n${fill(letter.body)}`}</p>
          <Button type="submit" disabled={pending}>{t("send_invite")}</Button>
        </form>
      ) : (
        <Button variant="link" size="flush" className="justify-self-start" disabled={pending} onClick={() => run(getClinicInvite, setLetter)}>{t("not_here")}</Button>
      )}
      <ActionError error={error} />
    </div>
  );
}
