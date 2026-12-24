import type { RecordItem } from "./data";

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
