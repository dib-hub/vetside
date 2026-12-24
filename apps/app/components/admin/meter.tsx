import { cn } from "cn";
import { useFormatter, useTranslations } from "next-intl";
import { Problem } from "@/components/shared/problem";
import { level, type Level } from "@/lib/admin/logic";

const fills: Record<Level, { bar: string; text: string }> = {
  ok: { bar: "bg-primary", text: "text-muted-foreground" },
  near: { bar: "bg-warning-foreground", text: "font-medium text-warning-foreground" },
  over: { bar: "bg-destructive", text: "" },
};

/** Used against a limit. The words carry the state too, so colour is never the only signal. */
export function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const t = useTranslations("admin.meter");
  const f = useFormatter();
  const state = level(used, limit);
  const amount = t("amount", { used: f.number(used), limit: f.number(limit) });
  return (
    <div className="grid content-start gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-medium">{label}</p>
        <p className="text-sm whitespace-nowrap tabular-nums">{amount}</p>
      </div>
      <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)} aria-valuetext={`${amount}. ${t(state)}`} className="h-2 overflow-hidden rounded-full bg-border">
        <div className={cn("h-full rounded-full", fills[state].bar)} style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} />
      </div>
      {state === "over" ? <Problem>{t(state)}</Problem> : <p className={cn("text-sm", fills[state].text)}>{t(state)}</p>}
    </div>
  );
}
