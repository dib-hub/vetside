import { useId } from "react";
import { cn } from "cn";

/** Only for what a person confirmed or approved: at most one per card, and always beside text that says the same. */
export function Stamp({ text, className }: { text: string; className?: string }) {
  const ring = useId();
  return (
    <svg aria-hidden viewBox="0 0 128 128" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className={cn("size-32 shrink-0 text-primary", className)}>
      <circle cx="64" cy="64" r="63" strokeWidth="1.5" />
      <circle cx="64" cy="64" r="41" strokeWidth="1" strokeDasharray="3 4" />
      <path d="M50 60 62 78 82 50" strokeWidth="4" />
      <path id={ring} d="M64 116a52 52 0 1 1 .01 0" stroke="none" />
      <text className="font-mono uppercase" fontSize="12" letterSpacing="0.14em" fill="currentColor" stroke="none">
        <textPath href={`#${ring}`} startOffset="50%" textAnchor="middle">{text}</textPath>
      </text>
    </svg>
  );
}
