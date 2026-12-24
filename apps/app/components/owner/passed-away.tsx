"use client";

import { useTranslations } from "next-intl";
import { markPassedAway } from "@/lib/actions/owner";
import { ConfirmButton } from "@/components/shared/confirm-button";

export function PassedAway({ petId, name }: { petId: string; name: string }) {
  const t = useTranslations("owner.pets");
  return (
    <ConfirmButton
      variant="ghost"
      className="justify-self-start text-muted-foreground"
      label={t("passed_away", { name })}
      title={t("passed_away_title", { name })}
      body={t("passed_away_body")}
      confirm={t("passed_away_confirm")}
      action={() => markPassedAway(petId)}
    />
  );
}
