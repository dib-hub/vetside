import { RULE_KEYS, STRICT, type Region, type Rule, type RuleKey, type Validity } from "./keys";

export type Mode = "ADVICE" | "TRIAGE" | "TELEMEDICINE" | "PRESCRIBE_LIMITED" | "IN_PERSON_REQUIRED";

export const REQUESTED_MODES = ["video", "in_person", "async"] as const;

export type Input = {
  petRegion: Region;
  /** ISO codes, such as US-CA. Countries that license nationally use the country code, such as GB. */
  licenseRegions: string[];
  /** The day of each exam where the pet lives, as YYYY-MM-DD. Convert stored timestamps first. */
  vcpr: { lastInPersonAt: string | null; lastVideoAt: string | null };
  isNewPatient: boolean;
  /** "async" is care by message. Video when left out. */
  requestedMode?: (typeof REQUESTED_MODES)[number];
  /** The kinds of medicine this visit is expected to need. */
  drugClasses?: string[];
  /** The day of the visit where the pet lives, as YYYY-MM-DD. */
  at: string;
};

export type Reason =
  | "region_unknown" | "not_licensed" | "vcpr_valid" | "vcpr_not_valid" | "virtual_vcpr_ok" | "exam_needed"
  | "rx_allowed" | "rx_not_allowed" | "rx_until_exam" | "triage_only" | "drug_class_blocked";

// shortcut: the spec asks for allowed actions but does not list them, so this is the strictest plain reading, have the pilot vet check it before the clinic console relies on it
const ACTIONS = {
  ADVICE: ["advice"],
  TRIAGE: ["advice", "triage", "clinic_exam"],
  TELEMEDICINE: ["advice", "triage", "clinic_exam", "treat"],
  PRESCRIBE_LIMITED: ["advice", "triage", "clinic_exam", "treat", "prescribe"],
  IN_PERSON_REQUIRED: ["clinic_exam"],
} as const satisfies Record<Mode, string[]>;
export type Action = (typeof ACTIONS)[Mode][number];

export type Decision = {
  mode: Mode;
  allowedActions: Action[];
  limits: { maxSupplyDays: number; maxRefills: number };
  blockedDrugClasses: string[];
  reasons: Reason[];
  ruleIds: string[];
  rulesVersion: number;
  /** Rules that were missing or out of date, so the strictest answer was used. */
  fallbacks: RuleKey[];
};

export const STALE_AFTER_DAYS = 90;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export const isStale = (rule: Pick<Rule, "checked_on">, at: string) => !(daysBetween(rule.checked_on, at) <= STALE_AFTER_DAYS); // written this way so a broken date counts as stale

/** Drops versions of one rule that were withdrawn, moved to another day or overridden on the same day. They never come back. */
export const notReplaced = (versions: Rule[]) =>
  versions.filter((old) => !old.withdrawn && !versions.some((r) => r.replaces === old.id || (r.effective_from === old.effective_from && r.version > old.version)));

/** The row that started last for exactly this place, even if it has ended. */
export function lastStarted(rules: Rule[], region: Region, key: RuleKey, at: string): Rule | null {
  const versions = rules.filter((r) => r.country === region.country && r.subdivision === region.subdivision && r.key === key);
  const [latest] = notReplaced(versions).filter((r) => r.effective_from <= at).sort((a, b) => b.effective_from.localeCompare(a.effective_from));
  return latest ?? null;
}

/** The row in force on a day for exactly this place. When the last one has ended there is no rule: an older row never comes back. */
export function ruleAt(rules: Rule[], region: Region, key: RuleKey, at: string): Rule | null {
  const latest = lastStarted(rules, region, key, at);
  return latest && (!latest.effective_to || at < latest.effective_to) ? latest : null;
}

/** The country's row counts only until the state has one of its own. After a state's row ends, nothing looser takes over. */
export const findRule = (rules: Rule[], region: Region, key: RuleKey, at: string) =>
  ruleAt(rules, lastStarted(rules, region, key, at) ? region : { ...region, subdivision: null }, key, at);

/** Adds calendar months. 31 August plus 6 months is the last day of February, not 3 March. */
export function addMonths(date: string, months: number) {
  const [y, m, d] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

/** An exam counts up to and including the day its months run out. A date in the future never counts. */
const examCounts = (date: string | null, months: number, at: string) =>
  date !== null && months > 0 && date <= at && at <= addMonths(date, months);

/** Their states and provinces license vets. Elsewhere a national licence is enough. */
export const LICENSED_BY_REGION = ["US", "CA"];
const isLicensed = ({ country, subdivision }: Region, licences: string[]) =>
  (subdivision !== null && licences.includes(subdivision)) || (!LICENSED_BY_REGION.includes(country) && licences.includes(country));

/** What the law allows for one visit. A missing or out-of-date rule always gives the strictest answer. */
export function decide(input: Input, rules: Rule[]): Decision {
  const { petRegion, at, requestedMode = "video", drugClasses = [] } = input;
  const used: Rule[] = [];
  const fallbacks: RuleKey[] = [];
  const reasons: Reason[] = [];

  const read = <K extends RuleKey>(key: K): (typeof STRICT)[K] => {
    const rule = findRule(rules, petRegion, key, at);
    if (!rule || isStale(rule, at)) {
      fallbacks.push(key);
      return STRICT[key];
    }
    used.push(rule);
    // shortcut: trusts the value's type, parse rule rows with Zod where they are loaded once they come from the database
    return rule.value as (typeof STRICT)[K];
  };
  const result = (mode: Mode, rx?: { days: number; refills: number; blocked: string[] }): Decision => ({
    mode,
    allowedActions: ACTIONS[mode].filter((a) => a !== "prescribe" || !drugClasses.length || drugClasses.some((c) => !rx?.blocked.includes(c))),
    limits: { maxSupplyDays: rx?.days ?? 0, maxRefills: rx?.refills ?? 0 },
    blockedDrugClasses: rx?.blocked ?? [],
    reasons,
    ruleIds: used.map((r) => r.id),
    rulesVersion: Math.max(0, ...used.map((r) => r.version)),
    fallbacks,
  });

  const known = RULE_KEYS.some((key) => findRule(rules, petRegion, key, at));
  if (!known) reasons.push("region_unknown");

  if (!isLicensed(petRegion, input.licenseRegions)) {
    reasons.push("not_licensed");
    return result("ADVICE");
  }

  const validity: Validity = read("vcpr_validity");
  const { lastInPersonAt, lastVideoAt } = input.vcpr;
  if (examCounts(lastInPersonAt, validity.in_person_months, at) || examCounts(lastVideoAt, validity.video_months, at)) {
    reasons.push("vcpr_valid");
  } else {
    reasons.push("vcpr_not_valid");
    const canStartByVideo =
      read("virtual_vcpr_allowed") && (!input.isNewPatient || read("new_patient_video_allowed")) && !read("exam_before_telemedicine");
    if (!canStartByVideo) {
      reasons.push("exam_needed");
      return result("IN_PERSON_REQUIRED");
    }
    reasons.push("virtual_vcpr_ok");
    // shortcut: the spec never says when TRIAGE applies. A message is not an exam, so it cannot start care, ask the pilot vet before messages are offered as visits
    if (requestedMode === "async") {
      reasons.push("triage_only");
      return result("TRIAGE");
    }
  }

  // A supply limit of 0 days means nothing can be prescribed, so the visit stays telemedicine only.
  const days = read("remote_rx_allowed") ? read("rx_max_supply_days") : 0;
  // Without the list of medicines that need an exam, nobody can tell which are safe to prescribe.
  const blocked = days > 0 ? read("in_person_drug_classes") : null;
  if (!blocked) {
    reasons.push("rx_not_allowed");
    return result("TELEMEDICINE");
  }
  reasons.push("rx_allowed");
  if (read("rx_until_in_person")) reasons.push("rx_until_exam");
  if (drugClasses.some((c) => blocked.includes(c))) reasons.push("drug_class_blocked");
  return result("PRESCRIBE_LIMITED", { days, refills: read("rx_max_refills"), blocked });
}
