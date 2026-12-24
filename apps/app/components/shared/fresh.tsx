"use client";

import { Fragment, type ReactNode } from "react";
import { useRouter } from "next/navigation";

/** Next.js keeps a page's state when you leave it. This starts again on every visit, so an old choice is never sent for a new request. */
export function Fresh({ on = "", children }: { on?: string; children: ReactNode }) {
  const { bfcacheId } = useRouter();
  return <Fragment key={`${bfcacheId}/${on}`}>{children}</Fragment>;
}
