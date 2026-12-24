import type { ReactNode } from "react";

export function Section({ title, action, children }: { title: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] content-start gap-3">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="min-w-0 font-display text-[1.75rem] leading-9">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
