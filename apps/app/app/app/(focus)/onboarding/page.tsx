import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Onboarding } from "@/components/owner/onboarding";
import { getClinicInvites, getLinkedClinics, getPets, getViewer } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.onboarding"))("title") };
}

export default async function OnboardingPage() {
  const viewer = await getViewer(); // getOwner would send an unfinished owner back here
  if (viewer.role === "sitter" || viewer.onboarding_step > 5) redirect("/app");
  const [clinics, invites, pets] = await Promise.all([getLinkedClinics(), getClinicInvites(), getPets()]);
  return <Onboarding viewer={viewer} linked={clinics} invites={invites} pet={pets[0]} />;
}
