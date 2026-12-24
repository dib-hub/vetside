"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { markNotificationsRead } from "@/lib/actions/owner";
import { ActionButton } from "@/components/shared/action-button";

/** Opens the item and marks the notification as read. */
export function NoticeLink({ id, href, className, children }: { id: string; href: string; className?: string; children: ReactNode }) {
  return <Link href={href} className={className} onClick={() => { markNotificationsRead(id); }}>{children}</Link>;
}

export function MarkAllRead() {
  const t = useTranslations("owner.notifications");
  return <ActionButton label={t("mark_all")} action={() => markNotificationsRead(null)} />;
}
