import type { ReactNode } from "react";
import { cn } from "cn";
import { CircleAlert, Info, TriangleAlert } from "lucide-react";

const tones = {
  info: { box: "bg-secondary text-secondary-foreground", icon: Info },
  warning: { box: "bg-warning text-foreground *:first:text-warning-foreground", icon: TriangleAlert },
  danger: { box: "border border-destructive bg-card text-destructive", icon: CircleAlert },
};

export function Banner({ tone = "info", children, action }: { tone?: keyof typeof tones; children: ReactNode; action?: ReactNode }) {
  const { box, icon: Icon } = tones[tone];
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl px-6 py-4", box)}>
      <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.5} />
      <div className="min-w-0 flex-1 basis-48">{children}</div>
      {action}
    </div>
  );
}
