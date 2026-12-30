import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignInForm } from "@/components/shared/auth/sign-in-form";
import { getStaffMembers } from "@/lib/clinic/data";
import { SAMPLE_PEOPLE } from "@/lib/sample-people";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.signIn");
  return { title: t("title") };
}

export default async function SignInPage() {
  const members = (await getStaffMembers()).filter((member) => member.twoStepSetUp);
  return <SignInForm accounts={[...SAMPLE_PEOPLE, ...members].map(({ fullName, role, email }) => ({ fullName, role, email }))} />;
}
