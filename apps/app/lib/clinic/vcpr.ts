import type { Status } from "@repo/core";
import type { VcprEvent } from "./data";
import { addMonths } from "./dates";
import { licenseStatus } from "./license";

export type VcprValidity = { inPersonMonths: number; videoMonths: number };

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
