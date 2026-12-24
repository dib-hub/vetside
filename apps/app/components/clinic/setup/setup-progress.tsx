import { useTranslations } from "next-intl";
import { SETUP_STEPS } from "@/lib/clinic/setup";

export function SetupProgress({ done }: { done: number }) {
  const t = useTranslations("setup");
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <p className="text-sm tabular-nums">{t("progress", { done, total: SETUP_STEPS.length })}</p>
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-border">
        <div className="h-full bg-primary" style={{ width: `${(done / SETUP_STEPS.length) * 100}%` }} />
      </div>
    </div>
  );
}
