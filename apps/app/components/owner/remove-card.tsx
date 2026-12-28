"use client";

import { useTranslations } from "next-intl";
import { removeCard } from "@/lib/actions/owner";
import { When } from "@/components/shared/time";
import { ConfirmButton } from "@/components/shared/confirm-button";

export function RemoveCard({ id, name, chargedAt, tz }: { id: string; name: string; chargedAt: string | null; tz: string }) {
  const t = useTranslations("owner.payments");
  return <ConfirmButton label={t("remove")} title={t("remove_title", { card: name })} body={chargedAt ? t.rich("remove_booked", { date: () => <When key="d" at={chargedAt} tz={tz} /> }) : t("remove_body")} confirm={t("remove")} action={() => removeCard(id)} />;
}
