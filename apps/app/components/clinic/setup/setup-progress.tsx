import { useTranslations } from "next-intl";
import { setupSteps, type SetupStepKey } from "@/lib/clinic/setup";
import type { PlanName } from "@/lib/clinic/subscription";

export function SetupProgress({ done, plan }: { done: SetupStepKey[]; plan: PlanName }) {
  const t = useTranslations("setup");
  const steps = setupSteps(plan);
  const count = steps.filter(({ key }) => done.includes(key)).length;
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <p className="text-sm tabular-nums">{t("progress", { done: count, total: steps.length })}</p>
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-border">
        <div className="h-full bg-primary" style={{ width: `${(count / steps.length) * 100}%` }} />
      </div>
    </div>
  );
}
