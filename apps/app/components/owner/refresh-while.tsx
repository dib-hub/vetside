"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Keeps the page up to date while files are being read. */
export function RefreshWhile({ on }: { on: boolean }) {
  const router = useRouter();
  // shortcut: asks again every 2 seconds, switch to Supabase Realtime once supabase/ exists
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(timer);
  }, [on, router]);
  return null;
}
