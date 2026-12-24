import type { Rule, RuleKey, RuleValue } from "./keys";

// The seed table from page 7 of the spec, copied as written. The spec gives no source links, so none are invented here.
const SPEC: [region: string, key: RuleKey, value: RuleValue, from?: string][] = [
  ["US", "virtual_vcpr_allowed", false],
  ["US-AZ", "virtual_vcpr_allowed", true], ["US-AZ", "rx_max_supply_days", 14], ["US-AZ", "rx_max_refills", 1],
  ["US-FL", "virtual_vcpr_allowed", true], ["US-FL", "rx_max_supply_days", 30], ["US-FL", "rx_max_refills", 0],
  ["US-CA", "virtual_vcpr_allowed", true], ["US-CA", "vcpr_validity", { in_person_months: 12, video_months: 6 }, "2027-01-01"],
  ...["US-DC", "US-ID", "US-NJ", "US-VA", "US-VT", "US-OH"].map((r) => [r, "virtual_vcpr_allowed", true] as [string, RuleKey, RuleValue]),
  ["US-UT", "new_patient_video_allowed", false],
  ["CA-ON", "virtual_vcpr_allowed", true], ["CA-ON", "remote_rx_allowed", true], ["CA-ON", "in_person_drug_classes", ["controlled"]], ["CA-ON", "rx_until_in_person", true],
  ["GB", "remote_rx_allowed", true], ["GB", "in_person_drug_classes", ["antimicrobial", "antiparasitic", "controlled"]],
  ...["BE", "CZ", "DK", "FR", "IE", "NL", "PT", "ES"].map((r) => [r, "exam_before_telemedicine", true] as [string, RuleKey, RuleValue]),
  ["DE", "online_rx_sale_allowed", false], ["FR", "online_rx_sale_allowed", false],
];

/** `checked_on` is the day someone last confirmed the row. The spec does not give a start date, so rows without one start early. */
export const seedRules = (checked_on: string): Rule[] =>
  SPEC.map(([region, key, value, effective_from = "2020-01-01"], i) => ({
    id: `00000000-0000-4000-9000-${String(i + 1).padStart(12, "0")}`, country: region.slice(0, 2), subdivision: region.includes("-") ? region : null, key, value,
    effective_from, effective_to: null, source_url: null, checked_on, version: 1, replaces: null,
  }));
