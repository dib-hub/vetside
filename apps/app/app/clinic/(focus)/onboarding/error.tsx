"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function OnboardingError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorState retry={retry} />;
}
