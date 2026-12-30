"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { leave } from "./leave";

export function SwitchAccount() {
  const t = useTranslations("auth");
  return (
    <form action={leave}>
      <Button type="submit" variant="outline" className="w-full">
        {t("switchAccount")}
      </Button>
    </form>
  );
}
