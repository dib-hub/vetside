"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { SendIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { FieldError, TextareaField, TextField } from "@/components/shared/form-fields";
import { AlertDialog, AlertDialogContent } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { OwnerSummary } from "@/lib/clinic/data";
import { ownerSummarySchema } from "@/lib/clinic/setup-schemas";
import { useFields } from "../setup/setup-form";
import { useBlocker } from "./use-blocker";

export const LISTS = ["whatToDo", "watchFor", "nextSteps"] as const;

/** A vet changes the draft, then approves and sends it in one step. */
export function OwnerSummaryForm({
  summary,
  ownerName,
  blocker: reason,
  isPrimary,
  onSave,
  onSend,
  children,
}: {
  summary: OwnerSummary;
  ownerName: string;
  /** Why the summary cannot be sent yet. */
  blocker: string | null;
  isPrimary: boolean;
  onSave: (summary: OwnerSummary) => void;
  onSend: (summary: OwnerSummary) => void;
  children: React.ReactNode;
}) {
  const t = useTranslations("visit.summary");
  const tSetup = useTranslations("setup");
  const form = useForm({
    resolver: zodResolver(ownerSummarySchema),
    defaultValues: {
      headline: summary.headline,
      whatWeFound: summary.whatWeFound,
      ...(Object.fromEntries(LISTS.map((key) => [key, summary[key].join("\n")])) as Record<(typeof LISTS)[number], string>),
    },
  });
  const field = useFields(form);
  const { isDirty, errors } = form.formState;
  const [checked, setChecked] = useState<OwnerSummary | null>(null);
  const blocker = useBlocker(reason);
  const [wasSaved, setWasSaved] = useState(false);
  const sendButton = useRef<HTMLButtonElement>(null);

  return (
    <form
      noValidate
      method="post"
      onSubmit={form.handleSubmit((data) => {
        onSave(data);
        form.reset(form.getValues(), { keepValues: true });
        setWasSaved(true);
      })}
      className="flex flex-col gap-6"
    >
      <TextField label={t("headline")} maxLength={150} {...field("headline")} />
      <TextareaField label={t("whatWeFound")} rows={5} maxLength={2000} {...field("whatWeFound")} />
      {children}
      {LISTS.map((key) => (
        <TextareaField key={key} label={t(key)} hint={t("lines")} isOptional rows={3} maxLength={2000} {...field(key)} />
      ))}
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
        <Button
          ref={sendButton}
          type="button"
          variant={isPrimary ? "default" : "outline"}
          onClick={() => {
            if (!blocker.isBlocked()) void form.handleSubmit(setChecked)();
          }}
        >
          <SendIcon aria-hidden strokeWidth={1.5} />
          {t("send")}
        </Button>
        <Button type="submit" variant="outline">
          {t("save")}
        </Button>
        <p role="status" className="text-sm">
          {wasSaved && !isDirty && t("saved")}
        </p>
        {blocker.shown && <FieldError>{blocker.shown}</FieldError>}
        {Object.keys(errors).length > 0 && <FieldError>{tSetup("invalid")}</FieldError>}
      </div>
      <AlertDialog open={checked !== null} onOpenChange={(isOpen) => !isOpen && setChecked(null)}>
        <AlertDialogContent
          title={t("confirm.title", { owner: ownerName })}
          body={t("confirm.body")}
          cancelLabel={t("confirm.cancel")}
          confirm={
            <Button type="button" onClick={() => checked && onSend(checked)}>
              <SendIcon aria-hidden strokeWidth={1.5} />
              {t("confirm.send")}
            </Button>
          }
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            sendButton.current?.focus();
          }}
        />
      </AlertDialog>
    </form>
  );
}
