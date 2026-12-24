import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { NotBuilt } from "@/components/clinic/not-built";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { PublishStep } from "@/components/clinic/setup/publish-step";
import { SetupSection } from "@/components/clinic/setup/setup-section";
import { Button } from "@/components/ui/button";
import { SETUP_STEPS } from "@/lib/clinic/setup";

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
      <Step params={params} />
    </Suspense>
  );
}

async function Step({ params }: Pick<Props, "params">) {
  const [step, t] = await Promise.all([findStep(params), getTranslations()]);
  if (!step) notFound();
  if ("phase" in step) {
    return (
      <NotBuilt screen={step.key} phase={step.phase}>
        <Button asChild variant="outline">
          <Link href="/clinic/onboarding">{t("setup.allSteps")}</Link>
        </Button>
      </NotBuilt>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <ScreenHeader
          title={t(`console.screens.${step.key}`)}
          about={step.key === "publish" ? undefined : t(`settings.about.${step.key}`)}
          back={{ href: "/clinic/onboarding", label: t("setup.allSteps") }}
        />
        <p className="text-sm text-muted-foreground tabular-nums">
          {t("setup.stepOf", { step: SETUP_STEPS.indexOf(step) + 1, total: SETUP_STEPS.length })}
        </p>
      </div>
      {step.key === "publish" ? <PublishStep /> : <SetupSection section={step.key} />}
    </div>
  );
}
