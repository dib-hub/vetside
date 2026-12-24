import type { Status } from "@repo/core";
import type { Rule, VcprEvent } from "./data";
import { addMonths } from "./dates";
import { licenseStatus } from "./license";
import type { RegionCode } from "./regions";
import { rulesFor } from "./rules";

export type VcprValidity = { inPersonMonths: number; videoMonths: number };

/** How long the relationship lasts in a region, or null when no checked rule says so. */
export function vcprValidity(rules: Rule[], region: RegionCode, on: string): VcprValidity | null {
  const found = rulesFor(rules, region, on).find(({ key }) => key === "vcpr_validity");
  return found?.status === "verified" && found.rule.key === "vcpr_validity" ? found.rule.value : null;
}

/** The day of the newest exam of one kind. */
export const lastExam = (events: Pick<VcprEvent, "kind" | "occurredOn">[], kind: VcprEvent["kind"]) =>
  events
    .filter((event) => event.kind === kind)
    .map(({ occurredOn }) => occurredOn)
    .sort()
    .at(-1);

/** The vet-client-patient relationship. Without a checked rule on how long it lasts, it counts as expired. */
export function vcprStatus(
  events: Pick<VcprEvent, "kind" | "occurredOn">[],
  validity: VcprValidity | null,
  today: string,
): { status: Status<"vcpr">; validUntil: string | null } {
  if (events.length === 0) return { status: "none", validUntil: null };
  const validUntil = validity
    ? events
        .map(({ kind, occurredOn }) =>
          addMonths(occurredOn, kind === "in_person_exam" ? validity.inPersonMonths : validity.videoMonths),
        )
        .sort()
        .at(-1)
    : undefined;
  if (!validUntil) return { status: "expired", validUntil: null };
  return { status: licenseStatus(validUntil, today), validUntil };
}

type End = { status: Status<"vcpr">; validUntil: string | null; deceasedOn: string | null };

/** The soonest to run out comes first. Then those without a date, and last the pets that have died. */
export function bySoonestEnd(a: End, b: End): number {
  // Letters sort after dates.
  const key = ({ status, validUntil, deceasedOn }: End) =>
    deceasedOn ? "c" : (validUntil ?? (status === "expired" ? "a" : "b"));
  return key(a).localeCompare(key(b));
}
