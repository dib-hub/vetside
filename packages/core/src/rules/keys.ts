// Every legal rule the engine knows, and what kind of value it holds (spec page 7).
export const RULE_TYPES = {
  virtual_vcpr_allowed: "boolean",
  new_patient_video_allowed: "boolean",
  vcpr_validity: "validity",
  exam_before_telemedicine: "boolean",
  remote_rx_allowed: "boolean",
  rx_max_supply_days: "integer",
  rx_max_refills: "integer",
  in_person_drug_classes: "list",
  rx_until_in_person: "boolean",
  online_rx_sale_allowed: "boolean",
} as const;

export type RuleKey = keyof typeof RULE_TYPES;
export const RULE_KEYS = Object.keys(RULE_TYPES) as RuleKey[];

export type Validity = { in_person_months: number; video_months: number };
export type RuleValue = boolean | number | string[] | Validity;

/** One row of the rules table. Dates are YYYY-MM-DD. A row stops on the day `effective_to`, not after it. */
export type Rule = {
  id: string;
  country: string;
  subdivision: string | null;
  key: RuleKey;
  value: RuleValue;
  effective_from: string;
  effective_to: string | null;
  source_url: string | null;
  checked_on: string;
  version: number;
  /** The waiting row this one was saved to replace. That row never takes effect. Not in the spec's table. */
  replaces: string | null;
  /** Saved to take back a waiting rule. This row holds no answer of its own. Not in the spec's table. */
  withdrawn?: boolean;
};

export type Region = { country: string; subdivision: string | null };

/** The classes the spec names. Rules and plans must use the same list, or a rule would block nothing. */
export const DRUG_CLASSES = ["antimicrobial", "antiparasitic", "controlled"] as const;

/** Used when a rule is missing or out of date. `null` for the drug list means every medicine. */
export const STRICT = {
  virtual_vcpr_allowed: false,
  new_patient_video_allowed: false,
  vcpr_validity: { in_person_months: 0, video_months: 0 } as Validity,
  exam_before_telemedicine: true,
  remote_rx_allowed: false,
  rx_max_supply_days: 0,
  rx_max_refills: 0,
  in_person_drug_classes: null as string[] | null,
  rx_until_in_person: true,
  online_rx_sale_allowed: false,
};
