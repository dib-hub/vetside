import type { Rule } from "./data";
import { daysBetween } from "./dates";
import type { RegionCode } from "./regions";

/** Every rule the app checks, from spec page 7, in the order the rules page shows them. */
export const RULE_KEYS = [
  "virtual_vcpr_allowed",
  "new_patient_video_allowed",
  "exam_before_telemedicine",
  "vcpr_validity",
  "remote_rx_allowed",
  "rx_max_supply_days",
  "rx_max_refills",
  "in_person_drug_classes",
  "rx_until_in_person",
  "online_rx_sale_allowed",
] as const satisfies readonly Rule["key"][];

export const CHECK_AGAIN_AFTER_DAYS = 90;

/** The rule in force for every key. Without one, or with one checked too long ago, the strictest answer counts. */
export function rulesFor(rules: Rule[], region: RegionCode, on: string) {
  return RULE_KEYS.map((key) => {
    const rule = rules
      .filter(
        (row) =>
          row.key === key &&
          [region, region.slice(0, 2)].includes(row.subdivision ?? row.country) &&
          row.effectiveFrom <= on &&
          (row.effectiveTo === null || row.effectiveTo >= on),
      )
      // A state's own rule wins over the country's, then the newest one does.
      .sort(
        (a, b) =>
          Number(b.subdivision !== null) - Number(a.subdivision !== null) || b.effectiveFrom.localeCompare(a.effectiveFrom),
      )
      .at(0);
    if (!rule) return { key, status: "missing" as const };
    const isStale = daysBetween(rule.checkedOn, on) > CHECK_AGAIN_AFTER_DAYS;
    return { key, status: isStale ? ("stale" as const) : ("verified" as const), rule };
  });
}
