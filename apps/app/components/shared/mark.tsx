import { cn } from "cn";
import mark from "@repo/ui/brand/mark.svg";
import stamp from "@repo/ui/brand/stamp.svg";

function Shape({ src, className }: { src: string; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-6 shrink-0 bg-current", className)} style={{ mask: `url("${src}") center / contain no-repeat` }} />;
}

/** The brand mark in the current text colour. Uses the asset itself, so it is never redrawn. */
export function Mark({ className }: { className?: string }) {
  return <Shape src={mark.src} className={className} />;
}

/** The small stamp beside something a person confirmed. Never the logo, and never on anything unconfirmed. */
export function StampMark({ className }: { className?: string }) {
  return <Shape src={stamp.src} className={className} />;
}

export function Wordmark({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-xl">
      <Mark />
      <span className="font-display font-[640]">{name}</span>
    </span>
  );
}
