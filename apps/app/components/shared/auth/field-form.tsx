"use client";

import { unstable_rethrow } from "next/navigation";
import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import type messages from "@/messages/en-US.json";
import { TextField } from "../form-fields";

type ErrorKey = `auth.errors.${keyof typeof messages.auth.errors}`;
type State = { value: string; error?: ErrorKey };

/** A form with one field. It keeps what was typed after an error and returns focus to the field. */
export function FieldForm({
  send,
  submitLabel,
  selectOnError = false,
  inputRef,
  defaultValue = "",
  ...field
}: Omit<React.ComponentProps<typeof TextField>, "ref" | "error" | "defaultValue"> & {
  send: (value: string) => Promise<{ ok: true } | { ok: false; error: ErrorKey }>;
  submitLabel: string;
  selectOnError?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  defaultValue?: string;
}) {
  const t = useTranslations();
  const ownRef = useRef<HTMLInputElement>(null);
  const input = inputRef ?? ownRef;
  // The value is read from the form, because React state misses text typed or autofilled before the script loads.
  const [state, submit, isPending] = useActionState(
    async (_previous: State, form: FormData): Promise<State> => {
      const value = String(form.get("value"));
      try {
        const result = await send(value);
        return { value, error: result.ok ? undefined : result.error };
      } catch (error) {
        // Lets a redirect through. Anything else did not reach the server or failed there.
        unstable_rethrow(error);
        return { value, error: "auth.errors.notSent" };
      }
    },
    { value: defaultValue },
  );

  useEffect(() => {
    if (!state.error) return;
    input.current?.focus();
    if (selectOnError) input.current?.select();
  }, [state, input, selectOnError]);

  return (
    <form action={submit} noValidate className="flex flex-col gap-4">
      <TextField
        {...field}
        ref={input}
        name="value"
        defaultValue={state.value}
        // Cleared while sending, so the same error a second time is announced again.
        error={!isPending && state.error ? t(state.error) : undefined}
      />
      <Button type="submit" disabled={isPending}>
        {submitLabel}
      </Button>
    </form>
  );
}
