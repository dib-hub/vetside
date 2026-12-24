"use client";

import { useTranslations } from "next-intl";
import { removeCard } from "@/lib/actions/owner";
import { ConfirmButton } from "@/components/shared/confirm-button";

export function RemoveCard({ id, name }: { id: string; name: string }) {
  const t = useTranslations("owner.payments");
  return <ConfirmButton label={t("remove")} title={t("remove_title", { card: name })} body={t("remove_body")} confirm={t("remove")} action={() => removeCard(id)} />;
}
