import { cn } from "cn";
import mark from "@repo/ui/brand/mark.svg";

/** The brand mark in the current text colour. Uses the asset itself, so it is never redrawn. */
export function Mark({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-block size-6 shrink-0 bg-current", className)} style={{ mask: `url("${mark.src}") center / contain no-repeat` }} />;
}

export function Wordmark({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-3 text-xl">
      <Mark />
      <span className="font-display font-medium tracking-[-0.01em]">{name}</span>
    </span>
  );
}
