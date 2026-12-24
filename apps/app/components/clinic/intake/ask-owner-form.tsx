"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { TextareaField } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import { askOwnerSchema } from "@/lib/clinic/setup-schemas";
import { useFields } from "../setup/setup-form";

export function AskOwnerForm({ onSend }: { onSend: (question: string) => void }) {
  const t = useTranslations("intake.ask");
  const form = useForm({ resolver: zodResolver(askOwnerSchema), defaultValues: { question: "" } });
  const field = useFields(form);
  return (
    <form noValidate method="post" onSubmit={form.handleSubmit(({ question }) => onSend(question))} className="flex flex-col gap-6">
      <TextareaField label={t("question")} hint={t("hint")} rows={5} maxLength={2000} {...field("question")} />
      <Button type="submit" className="self-start">
        {t("send")}
      </Button>
    </form>
  );
}
