import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { GrowthOnly } from "@/components/clinic/growth-only";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { PublishStep } from "@/components/clinic/setup/publish-step";
import { SetupSection } from "@/components/clinic/setup/setup-section";
import { StaffOnly } from "@/components/clinic/staff-only";
import { getStaff } from "@/lib/auth/session";
import { SETUP_STEPS, setupSteps } from "@/lib/clinic/setup";

type Props = PageProps<"/clinic/onboarding/[step]">;

async function findStep(params: Props["params"]) {
  const { step } = await params;
  return SETUP_STEPS.find(({ key }) => key === step);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [step, t] = await Promise.all([findStep(params), getTranslations("console.screens")]);
  return { title: t(step?.key ?? "onboarding") };
}

export default function OnboardingStepPage({ params }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      {/* The layout has the same check, but a page is sent even when its layout does not show it. */}
      <StaffOnly capability="settings.manage" screen="onboarding">
        <Step params={params} />
      </StaffOnly>
    </Suspense>
  );
}

async function Step({ params }: Pick<Props, "params">) {
  const [step, { plan }, t] = await Promise.all([findStep(params), getStaff(), getTranslations()]);
  if (!step) notFound();
  const steps = setupSteps(plan);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <ScreenHeader
          title={t(`console.screens.${step.key}`)}
          about={step.key === "publish" ? undefined : t(`settings.about.${step.key}`)}
          back={{ href: "/clinic/onboarding", label: t("setup.allSteps") }}
        />
        {steps.includes(step) && (
          <p className="text-sm text-muted-foreground tabular-nums">
            {t("setup.stepOf", { step: steps.indexOf(step) + 1, total: steps.length })}
          </p>
        )}
      </div>
      {step.key === "publish" ? (
        <GrowthOnly screen="clinic-page" heading="h2">
          <PublishStep />
        </GrowthOnly>
      ) : (
        <SetupSection section={step.key} />
      )}
    </div>
  );
}
