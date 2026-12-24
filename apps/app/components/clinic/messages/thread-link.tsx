import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { StatusBadge } from "@/components/shared/status-badge";
import type { Message, Thread } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { unreadIn } from "@/lib/clinic/messages";
import { cn } from "@/lib/utils";
import type { Option } from "../filter";
import type { InboxClinic } from "./inbox";

/** Who wrote a message, by name. */
export function useAuthor(ownerName: string, people: Option[]) {
  const t = useTranslations("inbox");
  return ({ from, staffId }: Pick<Message, "from" | "staffId">) => {
    if (from === "auto_reply") return t("autoReply");
    return from === "owner" ? ownerName : (people.find(({ id }) => id === staffId)?.name ?? "");
  };
}

/** Opens a conversation without a trip to the server, because everything is here already. The way back is the browser's too. */
export const openWithoutLoading = (href: string) => (event: { preventDefault: () => void }) => {
  event.preventDefault();
  window.history.pushState(null, "", href);
};

/** One conversation in the list. */
export function ThreadLink({
  thread,
  href,
  isCurrent,
  people,
  clinic: { now, timeZone },
}: {
  thread: Thread;
  href: string;
  isCurrent: boolean;
  people: Option[];
  clinic: InboxClinic;
}) {
  const t = useTranslations("inbox");
  const format = useFormatter();
  const authorOf = useAuthor(thread.ownerName, people);
  const { id, petName, ownerName, assigneeId, messages } = thread;
  const unread = unreadIn(thread);
  // An automatic reply would hide what the owner wrote.
  const last = messages.findLast(({ from }) => from !== "auto_reply") ?? messages[0];
  const assignee = people.find((person) => person.id === assigneeId)?.name;
  const text = last.body || t("photos", { count: last.photos.length });
  const isToday = dateInZone(last.sentAt, timeZone) === dateInZone(now, timeZone);

  return (
    <Link
      id={`thread-${id}`}
      href={href}
      onNavigate={openWithoutLoading(href)}
      aria-current={isCurrent || undefined}
      className={cn(
        "flex flex-col gap-1 rounded-sm border-l-4 px-3 py-3 text-sm transition-colors duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isCurrent
          ? "border-primary bg-secondary text-secondary-foreground"
          : "border-transparent hover:bg-accent hover:text-accent-foreground active:bg-muted active:text-foreground",
      )}
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-base font-medium wrap-break-word">{petName}</span>
        <time dateTime={last.sentAt} className="shrink-0 tabular-nums">
          {format.dateTime(
            new Date(last.sentAt),
            isToday ? { hour: "numeric", minute: "2-digit", timeZone } : { month: "short", day: "numeric", timeZone },
          )}
        </time>
      </span>
      <span className="wrap-break-word">{ownerName}</span>
      <span className="truncate text-muted-foreground">
        {last.from === "owner" ? text : t("preview", { author: authorOf(last), text })}
      </span>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {unread > 0 && <StatusBadge tone="active">{t("unread", { count: unread })}</StatusBadge>}
        <span className="text-muted-foreground">{assignee ? t("assigned", { name: assignee }) : t("notAssigned")}</span>
      </span>
    </Link>
  );
}
