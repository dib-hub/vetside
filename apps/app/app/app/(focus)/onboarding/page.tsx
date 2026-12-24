import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Onboarding } from "@/components/owner/onboarding";
import { getLinkedClinics, getOwner } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.onboarding"))("title") };
}

export default async function OnboardingPage() {
  const viewer = await getOwner();
  if (viewer.onboarding_step > 5) redirect("/app");
  return <Onboarding viewer={viewer} linked={(await getLinkedClinics()).length > 0} />;
}
