import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

export default async function Home() {
  const t = await getTranslations("app");
  return (
    <main className="flex flex-col items-start gap-6 p-8">
      <h1 className="font-display text-4xl text-primary">{t("homeTitle")}</h1>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/clinic">{t("openConsole")}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/app">{t("openOwnerApp")}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/admin">{t("openAdmin")}</Link>
        </Button>
      </div>
    </main>
  );
}
