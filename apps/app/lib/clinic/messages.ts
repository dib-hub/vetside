import type { Clinic, Thread } from "./data";
import { dateInZone, timeInZone, weekdayOf } from "./dates";

export const MAX_PHOTOS = 5;
export const MAX_MESSAGE = 2000;

export const THREAD_FILTERS = ["mine", "unassigned", "unread"] as const;
export type ThreadFilter = (typeof THREAD_FILTERS)[number];

/** Messages from the owner that came in after someone on the team last opened the thread. */
export const unreadIn = ({ messages, readAt }: Thread) =>
  messages.filter(({ from, sentAt }) => from === "owner" && (readAt === null || sentAt > readAt)).length;

export const unreadCount = (threads: Thread[]) => threads.reduce((total, thread) => total + unreadIn(thread), 0);

const lastSentAt = ({ messages }: Thread) => messages.at(-1)?.sentAt ?? "";

/** The threads of one filter, the one with the newest message first. */
export function threadsFor(threads: Thread[], filter: string | null, viewerId: string) {
  return threads
    .filter((thread) => {
      if (filter === "mine") return thread.assigneeId === viewerId;
      if (filter === "unassigned") return thread.assigneeId === null;
      return filter !== "unread" || unreadIn(thread) > 0;
    })
    .sort((a, b) => lastSentAt(b).localeCompare(lastSentAt(a)));
}

/** Whether any location is open. Outside those hours an owner who writes gets the automatic reply. */
export function isOpenAt({ locations, timezone }: Pick<Clinic, "locations" | "timezone">, at: string) {
  const time = timeInZone(at, timezone);
  const weekday = weekdayOf(dateInZone(at, timezone));
  return locations.some(({ hours }) => {
    const { isOpen, from, to } = hours[weekday];
    return isOpen && from <= time && time < to;
  });
}
