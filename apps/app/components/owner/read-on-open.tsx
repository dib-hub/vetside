"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { readNotices } from "@/lib/actions/owner";

/** Opening the page a notification leads to marks it as read, however the owner got there. */
export function ReadOnOpen({ unread }: { unread: string[] }) {
  const path = usePathname();
  const search = useSearchParams().toString();
  const href = search ? `${path}?${search}` : path;
  const waiting = unread.filter((link) => link === href).length;
  useEffect(() => {
    // Without a connection it stays unread, and the next opening tries again.
    if (waiting) readNotices(href).catch(console.warn);
  }, [href, waiting]);
  return null;
}
