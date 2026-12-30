"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/shared/banner";
import { useNow } from "@/components/shared/use-now";

/** Shows how long the time is held. When it runs out, the payment form goes away. */
export function HoldTimer({ until, serverNow, expired, children }: { until: string; serverNow: number; expired: ReactNode; children: ReactNode }) {
  const t = useTranslations("owner.book");
  const left = Math.ceil((Date.parse(until) - useNow(serverNow, 1000)) / 1000);
  const router = useRouter();
  const over = left <= 0;
  // The visit is now expired on the server, so the rest of the page has to follow.
  useEffect(() => {
    if (over) router.refresh();
  }, [over, router]);
  if (over) return <Banner tone="warning" action={expired}>{t("hold_over")}</Banner>;
  // Capped at 10:00 because the first render uses the time the page was opened.
  const shown = Math.min(left, 600);
  return (
    <>
      <p className="text-muted-foreground tabular-nums">{t("hold_left", { time: `${Math.floor(shown / 60)}:${String(shown % 60).padStart(2, "0")}` })}</p>
      {children}
    </>
  );
}
