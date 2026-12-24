import type { ComponentProps } from "react";
import { cn } from "cn";
import { Checkbox } from "@/components/ui/checkbox";

/** A checkbox with its text. The whole row can be tapped. */
export function CheckRow({ children, className, ...props }: ComponentProps<"input">) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-start gap-3", className)}>
      <Checkbox {...props} />
      {children}
    </label>
  );
}
