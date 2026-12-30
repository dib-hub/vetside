"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { removePet } from "@/lib/actions/owner";

export function RemovePet({ petId, name }: { petId: string; name: string }) {
  const t = useTranslations("owner.pets");
  const common = useTranslations("shared.common");
  const router = useRouter();
  return (
    <ConfirmButton
      variant="ghost"
      className="text-muted-foreground"
      label={t("remove_pet")}
      title={t("remove_pet_title", { name })}
      body={t("remove_pet_body")}
      confirm={common("remove")}
      action={() => removePet(petId)}
      onDone={() => router.replace("/app/pets")}
    />
  );
}
