import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

export function PageHeader({ title, intro, back, action }: { title: ReactNode; intro?: ReactNode; back?: { href: string; label: string }; action?: ReactNode }) {
  return (
    <header className="grid gap-2">
      {back && (
        <Link href={back.href} className="-ml-1 inline-flex min-h-11 items-center gap-1 justify-self-start text-sm font-semibold text-primary hover:text-primary-hover hover:underline active:text-primary-hover">
          <ChevronLeft aria-hidden className="size-5" strokeWidth={1.5} />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 tabIndex={-1} className="min-w-0 font-display text-4xl leading-11 tracking-[-0.01em] text-balance outline-none">{title}</h1>
        {action}
      </div>
      {intro && <p className="max-w-lg text-lg text-muted-foreground">{intro}</p>}
    </header>
  );
}
