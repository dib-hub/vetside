import type { Medicine, RuleDecision, Visit } from "./data";
import { dateInZone } from "./dates";

/** What the rules allow for a video visit (spec page 7), from the least to the most strict. */
export const VISIT_PATHS = ["prescribe_limited", "telemedicine", "triage", "advice", "in_person_required"] as const;
export type VisitPath = (typeof VISIT_PATHS)[number];

export const DRUG_CLASSES = ["antimicrobial", "antiparasitic", "controlled"] as const;

/** The path the visit is on: the vet's own choice, or else what the rules decided. */
export const currentPath = ({ path, stricter }: RuleDecision): VisitPath => stricter.at(-1)?.path ?? path;

/** A vet may only choose something stricter than the visit has now. */
export const stricterPaths = (decision: RuleDecision) => VISIT_PATHS.slice(VISIT_PATHS.indexOf(currentPath(decision)) + 1);

/**
 * The decision that holds for a visit now. It was made for one vet on one day, so a video visit that moved since,
 * that another vet does, or that never had one, gets the strictest path until the rules are checked again.
 */
export function decisionInForce(
  visit: Pick<Visit, "id" | "mode" | "vetId" | "startsAt">,
  decidedFor: Pick<Visit, "vetId" | "startsAt">,
  decision: RuleDecision | null,
  timeZone: string,
): RuleDecision | null {
  if (visit.mode !== "video") return null;
  const hasMoved =
    visit.vetId !== decidedFor.vetId ||
    dateInZone(visit.startsAt, timeZone) !== dateInZone(decidedFor.startsAt, timeZone);
  if (decision && !hasMoved) return decision;
  return {
    visitId: visit.id,
    path: "in_person_required",
    maxSupplyDays: 0,
    maxRefills: 0,
    blockedDrugClasses: [...DRUG_CLASSES],
    reasons: ["not_checked"],
    ruleIds: [],
    stricter: [],
  };
}

/** The limits for prescribing. A visit in the clinic has no decision, and so no limits. */
export function prescribingLimits(decision: RuleDecision | null) {
  if (!decision) return null;
  const { maxSupplyDays, maxRefills, blockedDrugClasses } = decision;
  return { isAllowed: currentPath(decision) === "prescribe_limited", maxSupplyDays, maxRefills, blockedDrugClasses };
}
export type PrescribingLimits = ReturnType<typeof prescribingLimits>;

type PlanProblem = {
  index: number;
  field: "name" | "durationDays" | "refills" | "drugClass";
  error: "noPrescribing" | "supplyLimit" | "refillLimit" | "drugClassLimit";
};

/** What in a plan goes past the limits. A plan with any of these cannot be saved, sent or completed. */
export function planProblems(
  medicines: Pick<Medicine, "durationDays" | "refills" | "drugClass">[],
  limits: PrescribingLimits,
): PlanProblem[] {
  if (!limits) return [];
  return medicines.flatMap(({ durationDays, refills, drugClass }, index) => {
    if (!limits.isAllowed) return { index, field: "name", error: "noPrescribing" };
    const problems: PlanProblem[] = [];
    if (durationDays > limits.maxSupplyDays) problems.push({ index, field: "durationDays", error: "supplyLimit" });
    if (refills > limits.maxRefills) problems.push({ index, field: "refills", error: "refillLimit" });
    if (limits.blockedDrugClasses.some((blocked) => blocked === drugClass)) {
      problems.push({ index, field: "drugClass", error: "drugClassLimit" });
    }
    return problems;
  });
}
