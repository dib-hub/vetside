"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { StateMessage } from "./state-message";

export function ErrorState({ retry }: { retry: () => void }) {
  const t = useTranslations();
  return (
    <StateMessage icon={TriangleAlertIcon} title={t("error.title")} body={t("error.body")}>
      <Button onClick={() => retry()}>{t("common.tryAgain")}</Button>
    </StateMessage>
  );
}
