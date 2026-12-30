"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ActionButton } from "@/components/shared/action-button";
import type { Result } from "@/lib/result";

/** Sends a waiting message once more and says so next to the button. `to` is read out, so rows can be told apart. */
export function SendAgain({ to, action }: { to: string; action: () => Promise<Result> }) {
  const t = useTranslations("shared.common");
  const [sent, setSent] = useState(false);
  return (
    <>
      <ActionButton label={<>{t("send_again")}<span className="sr-only"> {to}</span></>} action={action} onDone={() => setSent(true)} message={t("sent")} />
      {sent && <span className="text-sm text-muted-foreground">{t("sent")}</span>}
    </>
  );
}
