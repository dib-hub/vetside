"use client";

import { useEffect } from "react";

const KEY = "session";
export const forgetSession = () => localStorage.setItem(KEY, "");

/** When somebody signs in or out in one tab, the others load again. Otherwise they would keep showing, and saving for, the person before. */
export function WatchSession({ who }: { who: string }) {
  useEffect(() => {
    if (localStorage.getItem(KEY) !== who) localStorage.setItem(KEY, who);
    const changed = (e: StorageEvent) => {
      if (e.key === KEY && e.newValue !== who) location.reload();
    };
    addEventListener("storage", changed);
    return () => removeEventListener("storage", changed);
  }, [who]);
  return null;
}
