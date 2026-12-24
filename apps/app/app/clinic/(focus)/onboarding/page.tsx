import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SetupChecklist } from "@/components/clinic/setup/setup-checklist";
import { getClinic } from "@/lib/clinic/data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("onboarding") };
}

export default async function OnboardingPage() {
  const [clinic, t] = await Promise.all([getClinic(), getTranslations("setup")]);
  return (
    <div className="flex flex-col gap-8">
      <ScreenHeader title={t("title", { clinic: clinic.name })} about={t("about")} />
      <SetupChecklist />
    </div>
  );
}
