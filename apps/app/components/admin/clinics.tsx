"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { aria, Field } from "@/components/shared/field";
import { ActionError } from "@/components/shared/problem";
import { focusFirstProblem, useRun } from "@/components/shared/use-run";
import { Button } from "@/components/shared/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { pauseClinic, restoreClinic } from "@/lib/actions/admin";
import { reason as reasonSchema } from "@/lib/admin/schemas";
import type { AdminClinic } from "@/lib/admin/types";

/** Pausing or restoring a clinic always needs a reason, which is kept in the audit log. */
export function ClinicStatusButton({ clinic }: { clinic: AdminClinic }) {
  const t = useTranslations("admin.clinics");
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const { run, pending, error } = useRun();
  const parsed = reasonSchema.safeParse(text);
  const problem = tried && !parsed.success ? parsed.error.issues[0].message : undefined;
  const active = clinic.status !== "suspended";
  // Decided when the dialog opens. If someone else pauses the clinic meanwhile, this must not turn into a restore.
  const [pausing, setPausing] = useState(active);
  const words = pausing ? "suspend" : "restore";
  const toSetup = clinic.paused_from === "onboarding";
  const change = (next: boolean) => {
    setOpen(next);
    if (next) setPausing(active);
    else {
      setText("");
      setTried(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild><Button variant={active ? "destructive" : "default"}>{active && <TriangleAlert aria-hidden strokeWidth={1.5} />}{t(active ? "suspend" : "restore")}</Button></DialogTrigger>
      <DialogContent title={t(`${words}_title`, { name: clinic.name })} description={t(!pausing && toSetup ? "restore_body_setup" : `${words}_body`)}>
        <form noValidate className="grid gap-4" onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          focusFirstProblem(e.currentTarget);
          if (parsed.success) run(() => (pausing ? pauseClinic : restoreClinic)(clinic.id, text), () => change(false), t(pausing ? "paused" : "restored"));
        }}>
          <Field id="status-reason" label={t("reason")} error={problem}><Textarea {...aria("status-reason", problem)} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} /></Field>
          <ActionError error={error} />
          <Button type="submit" variant={pausing ? "destructive" : "default"} disabled={pending}>{pausing && <TriangleAlert aria-hidden strokeWidth={1.5} />}{pending ? t("saving") : t(words)}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
