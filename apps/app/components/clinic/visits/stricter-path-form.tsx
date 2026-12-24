"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { ChoiceField, FieldError, FieldGroup, TextareaField } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import { stricterPathSchema } from "@/lib/clinic/setup-schemas";
import type { VisitPath } from "@/lib/clinic/visit-path";
import { useFields } from "../setup/setup-form";

export function StricterPathForm({
  paths,
  onChoose,
}: {
  paths: VisitPath[];
  onChoose: (path: VisitPath, reason: string) => void;
}) {
  const t = useTranslations("visit.rules");
  const form = useForm({ resolver: zodResolver(stricterPathSchema), defaultValues: { reason: "" } });
  const field = useFields(form);
  const { error } = field("path");

  return (
    <form
      noValidate
      method="post"
      onSubmit={form.handleSubmit(({ path, reason }) => onChoose(path, reason))}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <FieldGroup legend={t("newPath")} className="flex flex-col">
          {paths.map((option) => (
            <ChoiceField key={option} type="radio" value={option} label={t(`paths.${option}.title`)} hint={t(`paths.${option}.about`)} {...form.register("path")} />
          ))}
        </FieldGroup>
        {error && <FieldError>{error}</FieldError>}
      </div>
      <TextareaField label={t("reason")} hint={t("reasonHint")} rows={3} maxLength={500} {...field("reason")} />
      <Button type="submit" className="self-start">
        {t("choose")}
      </Button>
    </form>
  );
}
