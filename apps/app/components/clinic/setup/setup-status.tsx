"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { nextStep, type SetupStepKey } from "@/lib/clinic/setup";
import type { PlanName } from "@/lib/clinic/subscription";
import { useSetupSteps } from "./onboarding-context";
import { SetupProgress } from "./setup-progress";

/** How far the setup is, until it is finished. */
export function SetupStatus({ savedSteps, plan }: { savedSteps: SetupStepKey[]; plan: PlanName }) {
  const t = useTranslations("settings");
  const [done] = useSetupSteps(savedSteps);
  if (!nextStep(done, plan)) return null;

  return (
    <section
      aria-labelledby="setup-title"
      className="flex flex-wrap items-end justify-between gap-6 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-6"
    >
      <div className="flex w-full max-w-sm flex-col gap-3">
        <h2 id="setup-title" className="font-display text-xl">
          {t("setupTitle")}
        </h2>
        <SetupProgress done={done} plan={plan} />
      </div>
      <Button asChild>
        <Link href="/clinic/onboarding">{t("openSetup")}</Link>
      </Button>
    </section>
  );
}
