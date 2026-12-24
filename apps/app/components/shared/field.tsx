import type { ReactNode } from "react";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import type { ValidationKey } from "@repo/core/validation";
import { Label } from "@/components/ui/label";
import { Problem } from "./problem";

export function Field({ id, label, hint, error, children, className }: { id: string; label: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  const t = useTranslations("shared.validation");
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? <Problem id={`${id}-note`}>{t(error as ValidationKey)}</Problem> : hint && <p id={`${id}-note`} className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Ties an input to its Field's label, hint and error. */
export const aria = (id: string, error?: unknown) => ({ id, "aria-invalid": Boolean(error), "aria-describedby": `${id}-note` });
