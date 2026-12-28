import { useFormatter, useTranslations } from "next-intl";
import type { Rule } from "@/lib/clinic/data";

/** What one rule says, in words. */
export function RuleAnswer({ rule }: { rule: Rule }) {
  const t = useTranslations("rules");
  const format = useFormatter();
  switch (rule.key) {
    case "vcpr_validity":
      return t("answers.validity", { inPerson: rule.value.inPersonMonths, video: rule.value.videoMonths });
    case "rx_max_supply_days":
      return t("answers.days", { count: rule.value });
    case "rx_max_refills":
      return t("answers.refills", { count: rule.value });
    case "in_person_drug_classes":
      return format.list(rule.value.map((drugClass) => t(`drugClasses.${drugClass}`)));
    default:
      return t(rule.value ? "answers.yes" : "answers.no");
  }
}
