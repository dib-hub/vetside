import type { Patient, RecordItem } from "./data";

/** What clinic staff wrote, or what the owner has checked. Anything else must never be shown as a fact. */
const isConfirmed = ({ source, confirmedOn }: RecordItem) => source === "clinic" || confirmedOn !== null;

export function splitRecord(items: RecordItem[], today: string) {
  const newestFirst = items.toSorted((a, b) => b.date.localeCompare(a.date));
  const timeline = newestFirst.filter(isConfirmed);
  return {
    timeline,
    unconfirmed: newestFirst.filter((item) => !isConfirmed(item)),
    allergies: timeline.filter(({ kind }) => kind === "allergy"),
    medicines: timeline.filter(({ kind, endsOn }) => kind === "medicine" && (endsOn === null || endsOn >= today)),
  };
}

/** Whether AI may work on this pet's data. The owner can take the consent back at any time. */
export const agreedToAi = ({ consents }: Pick<Patient, "consents">) =>
  consents.some(({ kind, revokedOn }) => kind === "ai_processing" && revokedOn === null);
