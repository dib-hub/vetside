"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2Icon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { ChoiceField, FieldError, FieldGroup, TextareaField, TextField } from "@/components/shared/form-fields";
import { AlertDialog, AlertDialogContent } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { IntakeSummary, RecordItem } from "@/lib/clinic/data";
import { intakeSummarySchema } from "@/lib/clinic/setup-schemas";
import { useFields } from "../setup/setup-form";

const LISTS = ["keyHistory", "currentMeds", "allergies", "missingInfo", "questionsForVet"] as const;
type Draft = Omit<IntakeSummary, "writtenBy" | "isEdited">;

/** Writes the summary of an intake, or changes the draft of the AI. */
export function IntakeForm({
  start,
  records,
  onSave,
  onCancel,
}: {
  start: Draft;
  /** Confirmed entries of the pet's record, to point the vet to. */
  records: RecordItem[];
  onSave: (summary: Draft, hasChanges: boolean) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("intake");
  const tErrors = useTranslations("setup");
  const tKinds = useTranslations("patients.kinds");
  const format = useFormatter();
  const { presentingProblem, duration, relevantItemIds } = start;
  const form = useForm({
    resolver: zodResolver(intakeSummarySchema),
    defaultValues: {
      presentingProblem,
      duration,
      relevantItemIds,
      ...(Object.fromEntries(LISTS.map((key) => [key, start[key].join("\n")])) as Record<(typeof LISTS)[number], string>),
    },
  });
  const field = useFields(form);
  const { isDirty, errors } = form.formState;
  const { setFocus } = form;
  const [isLeaving, setIsLeaving] = useState(false);

  // The button that opened this form is gone.
  useEffect(() => setFocus("presentingProblem"), [setFocus]);

  return (
    <form
      noValidate
      method="post"
      onSubmit={form.handleSubmit((summary) => onSave(summary, isDirty))}
      className="flex flex-col gap-6"
    >
      <TextareaField label={t("summary.presentingProblem")} rows={2} maxLength={500} {...field("presentingProblem")} />
      <TextField label={t("summary.duration")} maxLength={100} {...field("duration")} />
      {LISTS.map((key) => (
        <TextareaField key={key} label={t(`summary.${key}`)} hint={t("form.lines")} isOptional rows={3} maxLength={2000} {...field(key)} />
      ))}
      {records.length > 0 && (
        <FieldGroup legend={t("summary.relevantItemIds")} hint={t("form.recordsHint")}>
          {records.map(({ id, kind, name, date }) => (
            <ChoiceField
              key={id}
              type="checkbox"
              value={id}
              defaultChecked={relevantItemIds.includes(id)}
              label={t("form.record", {
                kind: tKinds(kind),
                name,
                date: format.dateTime(new Date(date), { dateStyle: "medium", timeZone: "UTC" }),
              })}
              {...form.register("relevantItemIds")}
            />
          ))}
        </FieldGroup>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
        <Button type="submit">{t("form.save")}</Button>
        <Button type="button" variant="outline" onClick={() => (isDirty ? setIsLeaving(true) : onCancel())}>
          {t("form.cancel")}
        </Button>
        {Object.keys(errors).length > 0 && <FieldError>{tErrors("invalid")}</FieldError>}
      </div>
      <AlertDialog open={isLeaving} onOpenChange={setIsLeaving}>
        <AlertDialogContent
          title={t("form.unsaved.title")}
          body={t("form.unsaved.body")}
          cancelLabel={t("form.unsaved.keep")}
          confirm={
            <Button type="button" variant="destructive" onClick={onCancel}>
              <Trash2Icon aria-hidden strokeWidth={1.5} />
              {t("form.unsaved.discard")}
            </Button>
          }
        />
      </AlertDialog>
    </form>
  );
}
