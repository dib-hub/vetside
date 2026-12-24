import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AuthIntro } from "@/components/shared/auth/auth-intro";
import { Button } from "@/components/ui/button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.expired");
  return { title: t("title") };
}

export default async function ExpiredPage() {
  const t = await getTranslations("auth.expired");
  return (
    <div className="flex flex-col items-start gap-8">
      <AuthIntro title={t("title")} body={t("body")} />
      <Button asChild>
        <Link href="/sign-in">{t("action")}</Link>
      </Button>
    </div>
  );
}
