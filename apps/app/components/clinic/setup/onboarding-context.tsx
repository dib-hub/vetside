"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext } from "react";
import { doneSteps, setupSteps, type SetupStepKey } from "@/lib/clinic/setup";
import type { PlanName } from "@/lib/clinic/subscription";
import { useTabList } from "../tab-data";

type Onboarding = { plan: PlanName; done: SetupStepKey[]; finish: (step: SetupStepKey) => void };

const OnboardingContext = createContext<Onboarding | null>(null);

/** Null in Settings, where the same forms save in place instead of moving to the next step. */
export const useOnboarding = () => useContext(OnboardingContext);

/** The finished setup steps, the same in onboarding and in Settings. */
export function useSetupSteps(saved: SetupStepKey[]) {
  const [steps, save] = useTabList("setup-steps", saved.map((id) => ({ id, isDone: true })));
  const finished = steps.filter(({ isDone }) => isDone).map(({ id }) => id);
  const done = doneSteps(saved.filter((step) => finished.includes(step)), finished);
  return [done, (id: SetupStepKey, isDone: boolean) => save({ id, isDone })] as const;
}

export function OnboardingProvider({
  saved,
  plan,
  children,
}: {
  saved: SetupStepKey[];
  plan: PlanName;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [done, setStep] = useSetupSteps(saved);

  function finish(step: SetupStepKey) {
    setStep(step, true);
    // The last step on Growth says itself that the setup is finished.
    if (step === "publish") return;
    const steps = setupSteps(plan);
    const next = steps[steps.findIndex(({ key }) => key === step) + 1];
    router.push(next ? `/clinic/onboarding/${next.key}` : "/clinic/onboarding");
  }

  return <OnboardingContext value={{ plan, done, finish }}>{children}</OnboardingContext>;
}
