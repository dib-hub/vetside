import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PlanBanner } from "@/components/clinic/billing/plan-banner";
import { FocusHeader } from "@/components/clinic/focus-header";
import { IdleLock } from "@/components/clinic/idle-lock";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { OnboardingProvider } from "@/components/clinic/setup/onboarding-context";
import { StaffOnly } from "@/components/clinic/staff-only";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getImports, getServices, getStaffMembers } from "@/lib/clinic/data";
import { completedSteps } from "@/lib/clinic/setup";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("setup");
  return (
    <div className="min-h-dvh">
      <FocusHeader href="/clinic" label={t("backToConsole")} />
      <Suspense fallback={null}>
        <PlanBanner />
      </Suspense>
      <main className="mx-auto max-w-4xl px-4 py-8 md:px-6 md:py-12">
        <Suspense fallback={<SectionSkeleton />}>
          <StaffOnly capability="settings.manage" screen="onboarding">
            <Progress>{children}</Progress>
          </StaffOnly>
        </Suspense>
      </main>
      <IdleLock />
    </div>
  );
}

async function Progress({ children }: { children: React.ReactNode }) {
  const [{ plan }, clinic, services, staff, imports] = await Promise.all([
    getStaff(),
    getClinic(),
    getServices(),
    getStaffMembers(),
    getImports(),
  ]);
  return (
    <OnboardingProvider saved={completedSteps(clinic, services, staff, imports)} plan={plan}>
      {children}
    </OnboardingProvider>
  );
}
