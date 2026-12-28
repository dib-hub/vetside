"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { TextareaField } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import { stageNoteSchema } from "@/lib/clinic/setup-schemas";
import { useFields } from "../setup/setup-form";

/** The words that go with a new stage. */
export function StageForm({
  label,
  saveLabel,
  isRequired,
  onSave,
}: {
  label: string;
  saveLabel: string;
  isRequired: boolean;
  onSave: (note: string) => void;
}) {
  const form = useForm({ resolver: zodResolver(stageNoteSchema(isRequired)), defaultValues: { note: "" } });
  const field = useFields(form);
  return (
    <form
      noValidate
      method="post"
      onSubmit={form.handleSubmit(({ note }) => onSave(note))}
      className="flex flex-col gap-6"
    >
      <TextareaField label={label} isOptional={!isRequired} rows={4} maxLength={2000} {...field("note")} />
      <Button type="submit" className="self-start">
        {saveLabel}
      </Button>
    </form>
  );
}
