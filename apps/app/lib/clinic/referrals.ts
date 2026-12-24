import { STATUS, type Status } from "@repo/core";
import type { Referral } from "./data";
import { addDays, dateInZone, daysBetween } from "./dates";

export const REFERRAL_DIRECTIONS = ["outgoing", "incoming"] as const;
export const REFERRAL_URGENCIES = ["routine", "soon", "urgent"] as const;

/** How long the link to the shared records works (spec page 6). */
export const REFERRAL_LINK_DAYS = 30;

type History = Pick<Referral, "history">;

/** The last step is where the referral stands. The schema makes sure there is always one. */
export const lastStep = ({ history }: History) => history[history.length - 1];

export const daysWithoutUpdate = (referral: History, today: string, timeZone: string) =>
  daysBetween(dateInZone(lastStep(referral).at, timeZone), today);

/** A referral that only the other clinic can still close is not ours to chase. */
export const isOverdue = (
  referral: Pick<Referral, "direction" | "history">,
  overdueDays: number,
  today: string,
  timeZone: string,
) => nextStage(referral) !== null && daysWithoutUpdate(referral, today, timeZone) >= overdueDays;

/** The last day the link to the shared records works. */
export const linkWorksUntil = ({ history }: History, timeZone: string) =>
  addDays(dateInZone(history[0].at, timeZone), REFERRAL_LINK_DAYS);

/**
 * The stage our team may set next. The clinic that gets a referral says how far it is, and the clinic that sent it closes it.
 * For our own referrals we can write down what the other clinic told us.
 */
export function nextStage({ direction, history }: Pick<Referral, "direction" | "history">): Status<"referral"> | null {
  const next = STATUS.referral[STATUS.referral.indexOf(lastStep({ history }).status) + 1] ?? null;
  return direction === "incoming" && next === "closed" ? null : next;
}

/** Whether a step must come with words: what the other clinic said, our report, or why a referral ends early. */
export function needsNote({ direction, history }: Pick<Referral, "direction" | "history">, stage: Status<"referral">): boolean {
  if (direction === "incoming") return stage === "report_back";
  return stage !== "closed" || lastStep({ history }).status !== "report_back";
}

/** Urgent ones come first, then what waits longest. What is closed comes last. */
export function byAttention(a: Pick<Referral, "urgency" | "history">, b: typeof a): number {
  const [stepA, stepB] = [lastStep(a), lastStep(b)];
  const closed = Number(stepA.status === "closed") - Number(stepB.status === "closed");
  if (closed !== 0) return closed;
  if (stepA.status === "closed") return stepB.at.localeCompare(stepA.at);
  return Number(b.urgency === "urgent") - Number(a.urgency === "urgent") || stepA.at.localeCompare(stepB.at);
}
