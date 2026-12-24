"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";

// shortcut: only says that it is not connected, open a Stripe customer portal session when the backend exists.
export function PortalButton() {
  const t = useTranslations("billing.portal");
  const [wasPressed, setWasPressed] = useState(false);
  return (
    <div className="flex flex-col items-start gap-3 border-t border-border pt-6">
      <p className="text-sm">{t("about")}</p>
      <Button onClick={() => setWasPressed(true)}>{t("open")}</Button>
      <p role="status" className="text-sm empty:sr-only">
        {wasPressed && t("demo")}
      </p>
    </div>
  );
}
