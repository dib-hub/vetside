"use client";

import { useTranslations } from "next-intl";
import { acceptInvite } from "@/lib/actions/auth/sign-in";
import { FieldForm } from "./field-form";

export function InviteForm({ token, invitedName }: { token: string; invitedName: string }) {
  const t = useTranslations("auth.invite");
  return (
    <FieldForm
      send={(fullName) => acceptInvite(token, fullName)}
      submitLabel={t("submit")}
      label={t("fullName")}
      autoComplete="name"
      defaultValue={invitedName}
    />
  );
}
