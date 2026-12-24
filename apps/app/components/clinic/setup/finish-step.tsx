"use client";

import { Button } from "@/components/ui/button";
import type { SetupStepKey } from "@/lib/clinic/setup";
import { useOnboarding } from "./onboarding-context";

/** Ends an onboarding step that has no form to save. Shows nothing in Settings. */
export function FinishStep({ step, variant, children }: { step: SetupStepKey; variant?: "outline"; children: React.ReactNode }) {
  const onboarding = useOnboarding();
  if (!onboarding) return null;
  return (
    <div className="border-t border-border pt-6">
      <Button variant={variant} onClick={() => onboarding.finish(step)}>
        {children}
      </Button>
    </div>
  );
}
