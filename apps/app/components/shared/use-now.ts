"use client";

import { useEffect, useState } from "react";

/** Starts from the server's time so the first render matches, then ticks. */
export function useNow(serverNow: number, everyMs: number) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}
