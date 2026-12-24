"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { FollowUp, Thread, Visit } from "@/lib/clinic/data";
import { dueFollowUps } from "@/lib/clinic/follow-ups";
import { unreadCount } from "@/lib/clinic/messages";
import { useVisits } from "./schedule-context";
import { useTabList } from "./tab-data";

/** What waits for this person today. Counts that are zero are left out. */
export function TodayCounters({
  visits: saved,
  followUps: savedFollowUps,
  followUpVisits,
  threads: savedThreads,
  today,
  canApproveIntake,
  canApproveSummaries,
}: {
  visits: Visit[];
  /** Left out for people who may not see them. */
  followUps?: FollowUp[];
  /** The visits the follow-ups are linked to. */
  followUpVisits: Visit[];
  threads: Thread[];
  today: string;
  canApproveIntake: boolean;
  canApproveSummaries: boolean;
}) {
  const t = useTranslations("today.counters");
  const [all] = useVisits(saved);
  const visits = all.filter(({ id }) => saved.some((visit) => visit.id === id));
  const [followUps] = useTabList("follow-ups", savedFollowUps ?? []);
  const [linkedVisits] = useVisits(followUpVisits);
  const [threads] = useTabList("threads", savedThreads);

  const counters = [
    {
      key: "intakes",
      count: canApproveIntake
        ? visits.filter((v) => v.intakeStatus === "summary_ready" && ["booked", "checked_in"].includes(v.status)).length
        : 0,
      href: "/clinic/intake?status=summary_ready",
    },
    {
      key: "summaries",
      count: canApproveSummaries ? visits.filter((v) => v.status === "completed" && v.ownerSummaryStatus === "draft").length : 0,
      href: "#needs_approval",
    },
    {
      key: "followUps",
      count: savedFollowUps ? dueFollowUps(followUps, linkedVisits, today).length : 0,
      href: "/clinic/follow-ups?due=now",
    },
    { key: "messages", count: unreadCount(threads), href: "/clinic/messages?show=unread" },
  ] as const;
  const open = counters.filter(({ count }) => count > 0);
  if (open.length === 0) return null;

  return (
    <section aria-labelledby="counters-title" className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h2 id="counters-title" className="w-full text-sm font-semibold sm:w-auto">
        {t("title")}
      </h2>
      <ul className="flex flex-wrap gap-2">
        {open.map(({ key, count, href }) => (
          <li key={key}>
            <Link
              href={href}
              className="inline-flex min-h-11 items-center rounded-md border border-input bg-card px-3 text-sm text-card-foreground transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:border-ring"
            >
              {t(key, { count })}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
