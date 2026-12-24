import type { ComponentProps } from "react";
import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import { control } from "@/components/ui/input";

export function NativeSelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <div className={cn("relative", className)}>
      <select data-slot="native-select" className={cn(control, "appearance-none pr-12")} {...props} />
      <ChevronDown aria-hidden className="pointer-events-none absolute top-3 right-3 size-5 text-muted-foreground" strokeWidth={1.5} />
    </div>
  );
}
