"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { PageHeader } from "./page-header";

export function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("shared.common");
  useEffect(() => console.error(error), [error]);
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-6 md:py-12">
      <PageHeader title={t("error_title")} intro={t("error_body")} />
      <Button onClick={() => retry()} className="justify-self-start">{t("try_again")}</Button>
    </main>
  );
}
