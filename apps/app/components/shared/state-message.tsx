import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** The shared layout for empty, error, no-access and not-found states: what happened, then one action. */
export function StateMessage({
  icon: Icon,
  title,
  body,
  heading: Heading = "h1",
  headingRef,
  children,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  heading?: "h1" | "h2" | "h3";
  /** For a message that takes the place of the control that had focus. */
  headingRef?: React.Ref<HTMLHeadingElement>;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex max-w-prose flex-col items-start gap-4 py-8">
      <Icon aria-hidden strokeWidth={1.5} className="size-8 text-primary" />
      <div className="flex flex-col gap-2">
        <Heading
          ref={headingRef}
          tabIndex={-1}
          className={cn(
            // Leaves room for the icon when the focus scrolls here.
            "scroll-mt-16 font-display text-balance outline-none",
            Heading === "h1" ? "text-[1.75rem] leading-9" : "text-xl",
          )}
        >
          {title}
        </Heading>
        <p className="text-muted-foreground">{body}</p>
      </div>
      {children}
    </div>
  );
}
