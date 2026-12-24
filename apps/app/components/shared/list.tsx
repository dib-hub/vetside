import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { ChevronRight } from "lucide-react";

/** Rows on the bare page, split by hairline rules. With `cards`, the rows become separate cards on a wide screen. */
export const List = ({ cards, className, ...props }: ComponentProps<"ul"> & { cards?: boolean }) => (
  <ul
    className={cn(
      "divide-y border-y",
      cards && "lg:grid lg:grid-cols-[repeat(auto-fit,minmax(24rem,1fr))] lg:gap-4 lg:divide-y-0 lg:border-0 lg:*:grid lg:*:grid-cols-[minmax(0,1fr)] lg:*:items-center lg:*:overflow-hidden lg:*:rounded-2xl lg:*:bg-card lg:*:px-6",
      className,
    )}
    {...props}
  />
);

/** One row of a List: text on one side, a button or status on the other. */
export const ListRow = ({ className, ...props }: ComponentProps<"li">) => <li className={cn("flex flex-wrap items-center justify-between gap-3 py-4", className)} {...props} />;

export function LinkRow({ href, current = false, children }: { href: string; current?: boolean; children: ReactNode }) {
  return (
    <Link href={href} aria-current={current ? "true" : undefined} className="-mx-4 flex min-h-14 items-center gap-3 rounded-xl px-4 py-4 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-muted aria-[current]:bg-accent aria-[current]:text-accent-foreground">
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
    </Link>
  );
}
