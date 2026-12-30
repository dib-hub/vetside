"use client";

import { BellIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Notification } from "@/lib/clinic/data";
import { NOTIFICATION_RULES } from "@/lib/clinic/notifications";
import { cn } from "@/lib/utils";
import { SidePanel } from "../side-panel";
import { useTabList } from "../tab-data";

/** The alerts of one person. `saved` holds only what their role may open. */
export function NotificationBell({
  saved,
  staffId,
  now,
  className,
}: {
  saved: Notification[];
  staffId: string;
  now: string;
  className?: string;
}) {
  const t = useTranslations("notifications");
  const format = useFormatter();
  const [isOpen, setIsOpen] = useState(false);
  const summary = useRef<HTMLParagraphElement>(null);
  const [all, save] = useTabList("notifications", saved);
  // "Preview as" changes the person while this tab remembers what the one before has read.
  const notifications = all.filter((notification) => notification.staffId === staffId);
  const unread = notifications.filter(({ readAt }) => readAt === null);
  const read = notifications.filter(({ readAt }) => readAt !== null);

  const markRead = (notification: Notification) => notification.readAt ?? save({ ...notification, readAt: now });

  // Someone who opened the thing itself needs no alert about it any more.
  const pathname = usePathname();
  const openThread = useSearchParams().get("thread");
  useEffect(() => {
    for (const notification of unread) {
      const { itemId } = notification;
      if (itemId && (pathname.endsWith(`/${itemId}`) || openThread === itemId)) save({ ...notification, readAt: now });
    }
  });

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={t("bell", { count: unread.length })}
        onClick={() => setIsOpen(true)}
        className={cn(
          "relative inline-flex size-11 shrink-0 items-center justify-center rounded-md transition-colors duration-150 ease-out outline-none focus-visible:ring-2",
          className,
        )}
      >
        <BellIcon aria-hidden strokeWidth={1.5} className="size-5" />
        {unread.length > 0 && (
          <span
            aria-hidden
            className="absolute top-0.5 right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-highlight px-1 text-xs font-semibold text-highlight-foreground ring-1 ring-highlight-foreground tabular-nums"
          >
            {unread.length}
          </span>
        )}
      </button>
      <SidePanel title={t("title")} about={t("about")} isOpen={isOpen} onClose={() => setIsOpen(false)} focusAfter="main">
        {notifications.length === 0 ? (
          <p className="text-muted-foreground">{t("empty")}</p>
        ) : (
          <>
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
              <p ref={summary} tabIndex={-1} role="status" className="text-sm outline-none">
                {t("unread", { count: unread.length })}
              </p>
              {unread.length > 0 && (
                <Button
                  variant="outline"
                  onClick={() => {
                    unread.forEach(markRead);
                    // The button goes away.
                    summary.current?.focus();
                  }}
                >
                  {t("markAll")}
                </Button>
              )}
            </div>
            <ul className="divide-y divide-border border-y border-border">
              {[...unread, ...read].map((notification) => {
                const { id, kind, itemId, subject, at, readAt } = notification;
                return (
                  <li key={id}>
                    <Link
                      href={NOTIFICATION_RULES[kind].href(itemId ?? "")}
                      onClick={() => {
                        markRead(notification);
                        setIsOpen(false);
                      }}
                      className="flex items-center gap-4 rounded-sm px-2 py-3 transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground"
                    >
                      <span className="min-w-0 flex-1">
                        <span className={cn("block wrap-break-word", readAt === null && "font-medium")}>
                          {t(`text.${kind}`, { subject })}
                        </span>
                        <time dateTime={at} className="block text-sm text-muted-foreground">
                          {format.relativeTime(new Date(at), new Date(now))}
                        </time>
                      </span>
                      {readAt === null && <StatusBadge tone="active">{t("new")}</StatusBadge>}
                      <ChevronRightIcon aria-hidden strokeWidth={1.5} className="size-5 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <Link
          href="/clinic/settings/notifications"
          onClick={() => setIsOpen(false)}
          className="-mx-2 inline-flex min-h-11 items-center self-start rounded-sm px-2 text-sm font-medium text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
        >
          {t("choose")}
        </Link>
      </SidePanel>
    </>
  );
}
