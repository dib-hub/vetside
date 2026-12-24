import type { ReactNode } from "react";
import type { Decision } from "@repo/core/rules/engine";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/shared/banner";

/** Says in plain words what the law allows for this visit. */
export function RulesBanner({ decision, action }: { decision: Decision; action?: ReactNode }) {
  const t = useTranslations("owner.rules");
  return (
    <Banner tone={decision.mode === "IN_PERSON_REQUIRED" ? "warning" : "info"} action={action}>
      {t(decision.mode, { days: decision.limits.maxSupplyDays })} {decision.reasons.includes("rx_until_exam") && t("until_exam")}
    </Banner>
  );
}
