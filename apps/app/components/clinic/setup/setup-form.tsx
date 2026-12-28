"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { FieldValues, Path, RegisterOptions, UseFormReturn } from "react-hook-form";
import { FieldError } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import type { SetupStepKey } from "@/lib/clinic/setup";
import type { SetupError } from "@/lib/clinic/setup-schemas";
import { ReadOnlyNote, useReadOnly } from "../read-only";
import { useOnboarding, useSetupSteps } from "./onboarding-context";

export type Form<Input extends FieldValues, Output> = UseFormReturn<Input, unknown, Output>;

/** Returns the props that connect a field to the form: name, value, handlers and its translated error. */
export function useFields<Input extends FieldValues, Output>(form: Form<Input, Output>) {
  const t = useTranslations("setup.errors");
  return (name: Path<Input>, options?: RegisterOptions<Input, Path<Input>>) => {
    const message = form.getFieldState(name, form.formState).error?.message;
    return {
      ...form.register(name, options),
      // Without this the server sends empty fields, which fill in only once the script has loaded.
      defaultValue: String(form.getValues(name) ?? ""),
      // Every message in the setup schemas is a key; errorKey() in setup-schemas.ts checks that.
      error: message ? t(message as SetupError) : undefined,
    };
  };
}

/** The error of a whole list, such as "add at least one". It belongs to the list, not to one of its fields. */
export function useListError<Input extends FieldValues, Output>(form: Form<Input, Output>, name: Path<Input>) {
  const t = useTranslations("setup.errors");
  const error = form.getFieldState(name, form.formState).error;
  const message = error?.root?.message ?? error?.message;
  return message ? t(message as SetupError) : undefined;
}

/** A settings form. In onboarding it finishes the step and moves on; in Settings it says the changes are kept. */
export function SetupForm<Input extends FieldValues, Output>({
  form,
  step,
  onSave,
  isSecondary = false,
  saveLabel,
  children,
}: {
  form: Form<Input, Output>;
  step?: SetupStepKey;
  /** For values that another screen in this tab shows. */
  onSave?: (values: Output) => void;
  /** For the second form on a screen, which has one primary button. */
  isSecondary?: boolean;
  /** Says what is saved when the screen has more to save. */
  saveLabel?: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("setup");
  const onboarding = useOnboarding();
  const [, setStep] = useSetupSteps([]);
  const isReadOnly = useReadOnly();
  const [wasSaved, setWasSaved] = useState(false);
  const { isDirty, errors } = form.formState;

  // shortcut: keeps the changes in this tab only, call the form's save action when the backend exists.
  function keepChanges(values: Output) {
    onSave?.(values);
    // Without keepValues the form reads ticks and choices back from the page one by one, and loses new ones.
    form.reset(form.getValues(), { keepValues: true });
    setWasSaved(true);
    if (step && onboarding) onboarding.finish(step);
    else if (step) setStep(step, true);
  }

  if (isReadOnly) {
    return (
      <div className="flex flex-col gap-8">
        <ReadOnlyNote />
        {/* Turns off every field and button inside, but keeps the text as easy to read as before. */}
        <fieldset
          disabled
          className="flex min-w-0 flex-col gap-8 **:disabled:opacity-100 [&_:is(input,select,textarea)]:bg-muted"
        >
          {children}
        </fieldset>
      </div>
    );
  }

  return (
    // post, so a submit before the script loads cannot put the fields into the address bar.
    <form noValidate method="post" onSubmit={form.handleSubmit(keepChanges)} className="flex flex-col gap-8">
      {children}
      <div className="flex flex-wrap items-center gap-4 border-t border-border pt-6">
        <Button type="submit" variant={isSecondary ? "outline" : "default"}>
          {saveLabel ?? t(onboarding ? "saveAndContinue" : "save")}
        </Button>
        <p role="status" className="text-sm">
          {wasSaved && !isDirty && t("saved")}
        </p>
        {Object.keys(errors).length > 0 && <FieldError>{t("invalid")}</FieldError>}
      </div>
    </form>
  );
}
