import { useTranslations } from "next-intl";
import { LinkButton } from "@/components/shared/link-button";
import { PageHeader } from "@/components/shared/page-header";

/** For every address that doesn't exist, and for admin pages opened without the role. */
export default function NotFound() {
  const t = useTranslations("shared.common");
  return (
    <main className="mx-auto grid w-full max-w-2xl content-start gap-6 px-4 py-6 md:py-12">
      <PageHeader title={t("not_found_title")} intro={t("not_found_body")} />
      <LinkButton href="/app" className="justify-self-start">{t("go_home")}</LinkButton>
    </main>
  );
}
