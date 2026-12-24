"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { verifyCode } from "@/lib/actions/auth/sign-in";
import { LAST_ACTIVITY_KEY } from "@/lib/auth/idle";
import { FieldForm } from "./field-form";

export function CodeForm({ submitLabel }: { submitLabel: string }) {
  const t = useTranslations("auth.code");

  // Signing in starts a new idle count, and any console still open in another tab locks too.
  useEffect(() => localStorage.removeItem(LAST_ACTIVITY_KEY), []);

  return (
    <FieldForm
      send={verifyCode}
      submitLabel={submitLabel}
      selectOnError
      label={t("label")}
      inputMode="numeric"
      autoComplete="one-time-code"
      className="tabular-nums"
    />
  );
}
