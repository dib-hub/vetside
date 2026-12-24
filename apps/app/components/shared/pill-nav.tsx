import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/** Switches between views of one page. */
export const PillNav = ({ label, children }: { label: string; children: ReactNode }) => <nav aria-label={label} className="flex flex-wrap gap-2">{children}</nav>;

export function PillLink({ current, ...props }: Omit<ComponentProps<typeof Link>, "className"> & { current: boolean }) {
  return (
    <Link
      aria-current={current ? "page" : undefined}
      className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-input bg-card px-4 text-sm font-medium hover:bg-muted active:bg-muted aria-[current]:border-primary aria-[current]:bg-accent aria-[current]:text-accent-foreground"
      {...props}
    />
  );
}
