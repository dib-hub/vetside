"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { FieldGroup, TextareaField, TextField } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import type { Template } from "@/lib/clinic/data";
import { messageTemplateSchema, templateSchema } from "@/lib/clinic/setup-schemas";
import { fillTemplate, TEMPLATE_FIELDS } from "@/lib/clinic/template";
import { SetupForm, useFields } from "./setup-form";

export function TemplateForm({ template, clinicName }: { template: Template; clinicName: string }) {
  const t = useTranslations("setup.templates");
  const hasSubject = template.subject !== "";
  const form = useForm({
    resolver: zodResolver(hasSubject ? templateSchema : messageTemplateSchema),
    defaultValues: { subject: template.subject, body: template.body },
  });
  const field = useFields(form);
  const [subject, body] = useWatch({ control: form.control, name: ["subject", "body"] });
  // The buttons insert where the cursor was last, which is the message until the subject is used.
  const lastUsed = useRef<{ name: "subject" | "body"; at: number }>({ name: "body", at: template.body.length });

  // A reminder or an automatic reply is not about a visit.
  const hasVisit = template.kind !== "reminder" && template.kind !== "auto_reply";
  const fields = TEMPLATE_FIELDS.filter((name) => hasVisit || name !== "visit_time");

  const sample = {
    owner_name: t("sample.owner_name"),
    pet_name: t("sample.pet_name"),
    clinic_name: clinicName,
    visit_time: t("sample.visit_time"),
    link: t("sample.link"),
  };

  function insert(name: string) {
    const target = lastUsed.current;
    const text = form.getValues(target.name);
    const placeholder = `{{${name}}}`;
    form.setValue(target.name, text.slice(0, target.at) + placeholder + text.slice(target.at), {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    });
    target.at += placeholder.length;
  }

  const rememberCursor = (event: React.SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, selectionStart } = event.currentTarget;
    lastUsed.current = { name: name === "subject" ? "subject" : "body", at: selectionStart ?? 0 };
  };

  return (
    <div className="grid items-start gap-8 xl:grid-cols-2">
      <SetupForm form={form}>
        {hasSubject && <TextField label={t("subject")} onSelect={rememberCursor} {...field("subject")} />}
        <TextareaField label={t("body")} rows={12} onSelect={rememberCursor} {...field("body")} />
        <FieldGroup legend={t("insert")} className="flex flex-wrap gap-2">
          {fields.map((name) => (
            <Button key={name} type="button" variant="outline" onClick={() => insert(name)}>
              {t(`fields.${name}`)}
            </Button>
          ))}
        </FieldGroup>
        {template.kind === "reminder" && <p className="text-sm text-muted-foreground">{t("needsApproval")}</p>}
      </SetupForm>
      <section
        aria-labelledby="preview-title"
        className="flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-6"
      >
        <div>
          <h2 id="preview-title" className="font-medium">
            {t("preview")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("previewAbout")}</p>
        </div>
        {hasSubject && (
          <p className="border-b border-border pb-4 font-medium wrap-break-word">{fillTemplate(subject, sample)}</p>
        )}
        <p className="max-w-prose wrap-break-word whitespace-pre-line">{fillTemplate(body, sample)}</p>
      </section>
    </div>
  );
}
