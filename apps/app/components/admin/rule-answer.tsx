import { useFormatter, useTranslations } from "next-intl";
import { DRUG_CLASSES, type RuleKey, type RuleValue } from "@repo/core/rules/keys";

/** Names a list of medicine classes. One we have no words for is shown as stored: hiding it would hide a legal limit. */
export function useDrugClassList() {
  const t = useTranslations("admin.rules");
  const f = useFormatter();
  return (classes: string[]) =>
    f.list(classes.map((stored) => {
      const known = DRUG_CLASSES.find((c) => c === stored);
      return known ? t(`drug_${known}`) : stored;
    }));
}

/** A rule's answer in plain words. `null` is the strict default for a drug list: every medicine. */
export function RuleAnswer({ ruleKey, value }: { ruleKey: RuleKey; value: RuleValue | null }) {
  const t = useTranslations("admin.rules");
  const listDrugs = useDrugClassList();
  if (value === null) return t("every_class");
  if (typeof value === "boolean") return t(value ? "yes" : "no");
  if (typeof value === "number") return t(ruleKey === "rx_max_refills" ? "refills" : "days", { count: value });
  if (Array.isArray(value)) return value.length ? listDrugs(value) : t("no_class");
  const { in_person_months, video_months } = value;
  return !in_person_months && !video_months ? t("no_validity") : t("validity", { clinic: in_person_months, video: video_months });
}
