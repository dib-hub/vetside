import { SearchXIcon } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main className="px-4 md:px-6">
      <StateMessage icon={SearchXIcon} title={t("title")} body={t("body")}>
        <Button asChild>
          <Link href="/">{t("home")}</Link>
        </Button>
      </StateMessage>
    </main>
  );
}
