import { SearchXIcon } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";

export default async function OnboardingNotFound() {
  const t = await getTranslations();
  return (
    <StateMessage icon={SearchXIcon} title={t("notFound.title")} body={t("notFound.body")}>
      <Button asChild>
        <Link href="/clinic/onboarding">{t("setup.allSteps")}</Link>
      </Button>
    </StateMessage>
  );
}
