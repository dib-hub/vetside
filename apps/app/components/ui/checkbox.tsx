import type { ComponentProps } from "react";
import { cn } from "cn";

/** As tall as one line of text, so it lines up without a margin. */
export function Checkbox({ className, ...props }: ComponentProps<"input">) {
  return <input data-slot="checkbox" type="checkbox" className={cn("size-6 shrink-0 accent-primary", className)} {...props} />;
}
