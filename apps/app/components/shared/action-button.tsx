"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/shared/button";
import type { Result } from "@/lib/result";
import { ActionError } from "./problem";
import { useRun } from "./use-run";

/** Runs a server action on one tap and shows its own error. For anything hard to undo, use ConfirmButton. */
export function ActionButton<T>({ label, busy = label, action, onDone, message, variant = "outline", size }: { label: ReactNode; busy?: ReactNode; action: () => Promise<Result<T>>; onDone?: (data: T) => void; message?: string; variant?: "outline" | "ghost" | "link"; size?: "flush" }) {
  const { run, pending, error } = useRun();
  return (
    <>
      <Button variant={variant} size={size} disabled={pending} onClick={() => run(action, onDone, message)}>{pending ? busy : label}</Button>
      <ActionError error={error} />
    </>
  );
}
