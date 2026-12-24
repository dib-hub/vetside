import type { ComponentProps } from "react";
import { cn } from "cn";
import { control } from "./input";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(control, "field-sizing-content py-3", className)} {...props} />;
}
