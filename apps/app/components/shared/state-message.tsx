import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** The shared layout for empty, error, no-access and not-found states: what happened, then one action. */
export function StateMessage({
  icon: Icon,
  title,
  body,
  heading: Heading = "h1",
  children,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  heading?: "h1" | "h2" | "h3";
  children?: React.ReactNode;
}) {
  return (
    <div className="flex max-w-prose flex-col items-start gap-4 py-8">
      <Icon aria-hidden strokeWidth={1.5} className="size-8 text-primary" />
      <div className="flex flex-col gap-2">
        <Heading className={cn("font-display text-balance", Heading === "h1" ? "text-[1.75rem] leading-9" : "text-xl")}>
          {title}
        </Heading>
        <p className="text-muted-foreground">{body}</p>
      </div>
      {children}
    </div>
  );
}
