"use client";

import type { ComponentProps } from "react";
import { useTranslations } from "next-intl";
import { leave } from "@/components/shared/auth/leave";
import { Button } from "@/components/shared/button";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";
import { ok } from "@/lib/result";

export function SignOut({ variant = "outline", className }: Pick<ComponentProps<typeof Button>, "variant" | "className">) {
  const t = useTranslations("shared.common");
  const { run, pending, error } = useRun();
  return (
    <>
      <Button variant={variant} className={className} disabled={pending} onClick={() => run(async () => { await leave(); return ok(); })}>{t("sign_out")}</Button>
      <ActionError error={error} />
    </>
  );
}
