import type { ComponentProps } from "react";
import { cn } from "cn";

/** The browser's own file button, in our style. */
export function FileInput({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="file-input"
      type="file"
      className={cn(
        "w-full min-w-0 text-sm font-normal text-muted-foreground file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-lg file:border file:border-solid file:border-input file:bg-card file:px-3 file:font-medium file:text-foreground hover:file:bg-muted active:file:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
      {...props}
    />
  );
}
