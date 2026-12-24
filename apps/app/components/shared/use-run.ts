"use client";

import { useState, useTransition } from "react";
import type { ErrorKey, Result } from "@/lib/result";
import { announce } from "./announcer";

/** After a failed submit, puts the keyboard on the first field that needs fixing. */
export const focusFirstProblem = (form: HTMLElement) => requestAnimationFrame(() => form.querySelector<HTMLElement>("fieldset[aria-invalid=true] input, :not(fieldset)[aria-invalid=true]")?.focus());

/** A finished action often removes its own button. Without this, keyboard users would lose their place. */
const keepFocus = () =>
  setTimeout(() => {
    if (document.activeElement === document.body) document.querySelector<HTMLElement>("main h1")?.focus();
  }, 250);

/** Runs a server action. If the connection drops, the form keeps its data and shows an error. */
export function useRun() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<ErrorKey | null>(null);

  /** `message` is read out to screen readers when it works. */
  function run<T>(action: () => Promise<Result<T>>, onDone?: (data: T) => void, message?: string) {
    setError(null);
    start(async () => {
      try {
        const result = await action();
        if (!result.ok) return setError(result.error);
        onDone?.(result.data);
        if (message) announce(message);
        keepFocus();
      } catch (cause) {
        console.error(cause);
        setError("connection");
      }
    });
  }

  return { run, pending, error };
}
