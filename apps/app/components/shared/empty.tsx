import type { ReactNode } from "react";

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid justify-items-start gap-3 rounded-3xl bg-muted px-6 py-12 md:px-12">
      <p className="font-display text-[1.75rem] leading-9">{title}</p>
      {children && <p className="max-w-lg text-muted-foreground">{children}</p>}
      {action}
    </div>
  );
}
