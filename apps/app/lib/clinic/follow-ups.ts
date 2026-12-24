import type { FollowUp, Visit } from "./data";
import { takesTime } from "./schedule";

export const isOpen = ({ stage }: Pick<FollowUp, "stage">) => stage !== "closed_won" && stage !== "closed_lost";

/** The open follow-ups with a next step today or earlier, and those whose visit will not happen. */
export const dueFollowUps = (followUps: FollowUp[], visits: Pick<Visit, "id" | "status">[], today: string) =>
  followUps.filter((followUp) => {
    if (!isOpen(followUp)) return false;
    if (followUp.nextActionOn !== null) return followUp.nextActionOn <= today;
    return visits.some((visit) => visit.id === followUp.visitId && !takesTime(visit));
  });

/** Care that owners first declined and then paid for in a month such as "2027-01". */
export function careWonBack(followUps: FollowUp[], month: string) {
  const won = followUps.filter(({ stage, closedOn }) => stage === "closed_won" && closedOn?.startsWith(month));
  return { count: won.length, amountCents: won.reduce((total, { recoveredCents }) => total + (recoveredCents ?? 0), 0) };
}
