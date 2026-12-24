import { CircleAlertIcon } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";

export function TextField({
  label,
  error,
  className,
  ...props
}: React.ComponentProps<"input"> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          "h-11 w-full rounded-md border border-input bg-card px-3 text-base text-card-foreground outline-none hover:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive",
          className,
        )}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="flex gap-2 text-sm text-destructive">
          <CircleAlertIcon aria-hidden strokeWidth={1.5} className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
