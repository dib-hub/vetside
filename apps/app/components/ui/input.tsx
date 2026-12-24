import type { ComponentProps } from "react";
import { cn } from "cn";

/** Text controls share one look. 16px text also stops iPhones zooming in on focus. */
export const control =
  "min-h-12 w-full min-w-0 rounded-xl border border-input bg-card px-4 text-base text-foreground placeholder:text-muted-foreground hover:border-foreground active:border-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-50 aria-invalid:border-destructive";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input data-slot="input" className={cn(control, className)} {...props} />;
}
