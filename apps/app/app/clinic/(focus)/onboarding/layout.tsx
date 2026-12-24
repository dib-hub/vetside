import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { IdleLock } from "@/components/clinic/idle-lock";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { OnboardingProvider } from "@/components/clinic/setup/onboarding-context";
import { StaffOnly } from "@/components/clinic/staff-only";
import { Brand } from "@/components/shared/brand";
import { getClinic, getImports, getServices, getStaffMembers } from "@/lib/clinic/data";
import { completedSteps } from "@/lib/clinic/setup";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations();
  return (
    <div className="min-h-dvh">
      <header>
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-6 bg-inverse px-4 py-2 text-inverse-foreground md:px-6">
          <Brand />
          <Link
            href="/clinic"
            className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium outline-none hover:bg-inverse-foreground/10 focus-visible:ring-2 focus-visible:ring-highlight active:bg-inverse-foreground/15"
          >
            {t("setup.backToConsole")}
          </Link>
        </div>
        <p className="border-b border-border bg-muted px-4 py-2 text-xs text-foreground md:px-6">
          {t("console.demoNotice")}
        </p>
      </header>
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
  const [clinic, services, staff, imports] = await Promise.all([
    getClinic(),
    getServices(),
    getStaffMembers(),
    getImports(),
  ]);
  return (
    <OnboardingProvider saved={completedSteps(clinic, services, staff, imports)}>{children}</OnboardingProvider>
  );
}
