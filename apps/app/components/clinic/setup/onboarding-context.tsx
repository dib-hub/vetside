"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { doneSteps, SETUP_STEPS, type SetupStepKey } from "@/lib/clinic/setup";

type Onboarding = { done: SetupStepKey[]; finish: (step: SetupStepKey) => void };

const OnboardingContext = createContext<Onboarding | null>(null);

/** Null in Settings, where the same forms save in place instead of moving to the next step. */
export const useOnboarding = () => useContext(OnboardingContext);

export function OnboardingProvider({ saved, children }: { saved: SetupStepKey[]; children: React.ReactNode }) {
  const router = useRouter();
  // shortcut: finished steps live in this tab only, read them from the saved clinic when the backend exists.
  const [finished, setFinished] = useState<SetupStepKey[]>([]);

  function finish(step: SetupStepKey) {
    setFinished((previous) => [...previous, step]);
    const position = SETUP_STEPS.findIndex(({ key }) => key === step);
    const next = SETUP_STEPS.slice(position + 1).find((item) => !("phase" in item));
    if (next) router.push(`/clinic/onboarding/${next.key}`);
  }

  return <OnboardingContext value={{ done: doneSteps(saved, finished), finish }}>{children}</OnboardingContext>;
}
