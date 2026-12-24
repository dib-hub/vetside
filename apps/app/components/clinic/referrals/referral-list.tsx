"use client";

import { ShareIcon } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { Tabs } from "radix-ui";
import { StateMessage } from "@/components/shared/state-message";
import { REFERRAL_TONE, StatusBadge } from "@/components/shared/status-badge";
import type { Referral } from "@/lib/clinic/data";
import { byAttention, lastStep, REFERRAL_DIRECTIONS } from "@/lib/clinic/referrals";
import { useUrlFilters } from "../filter";
import { useTabList } from "../tab-data";
import { OverdueBadge } from "./overdue-badge";
import { OverdueForm } from "./overdue-form";
import { useOverdueDays } from "./use-overdue-days";

export function ReferralList({
  referrals: saved,
  clinic,
  overdueDays: savedDays,
  canSetDays,
}: {
  referrals: Referral[];
  clinic: { now: string; timezone: string };
  overdueDays: number;
  canSetDays: boolean;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const [filters, setFilters] = useUrlFilters();
  const [referrals] = useTabList("referrals", saved);
  const [overdueDays, setOverdueDays] = useOverdueDays(savedDays);
  const day = (at: string) => format.dateTime(new Date(at), { dateStyle: "medium", timeZone: clinic.timezone });

  return (
    <>
      <Tabs.Root
        value={filters.get("tab") === "incoming" ? "incoming" : "outgoing"}
        onValueChange={(tab) => setFilters({ tab: tab === "incoming" ? tab : "" })}
      >
        <Tabs.List aria-label={t("referrals.tabs.label")} className="flex border-b border-input">
          {REFERRAL_DIRECTIONS.map((direction) => (
            <Tabs.Trigger
              key={direction}
              value={direction}
              className="-mb-px min-h-11 border-b-2 border-transparent px-4 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:text-primary data-[state=active]:border-primary data-[state=active]:text-foreground"
            >
              {t(`referrals.tabs.${direction}`, { count: referrals.filter((item) => item.direction === direction).length })}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {REFERRAL_DIRECTIONS.map((direction) => {
          const shown = referrals.filter((item) => item.direction === direction).sort(byAttention);
          return (
            <Tabs.Content key={direction} value={direction} tabIndex={-1} className="outline-none">
              {shown.length === 0 ? (
                <StateMessage
                  icon={ShareIcon}
                  heading="h2"
                  title={t(`referrals.empty.${direction}.title`)}
                  body={t(`referrals.empty.${direction}.body`)}
                />
              ) : (
                <ul className="divide-y divide-border border-b border-border">
                  {shown.map((referral) => {
                    const { status, at } = lastStep(referral);
                    return (
                      <li key={referral.id}>
                        <Link
                          href={`/clinic/referrals/${referral.id}`}
                          className="grid gap-x-6 gap-y-2 rounded-sm px-2 py-3 text-sm transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground md:grid-cols-[minmax(0,1fr)_18rem]"
                        >
                          <span className="min-w-0 wrap-break-word">
                            <span className="flex flex-wrap items-center gap-x-2">
                              <span className="text-base font-medium">{referral.pet.name}</span>
                              {referral.urgency === "urgent" && status !== "closed" && (
                                <StatusBadge tone="danger">{t("referrals.urgency.urgent")}</StatusBadge>
                              )}
                            </span>
                            <span className="block">
                              {t(direction === "outgoing" ? "referrals.to" : "referrals.from", { clinic: referral.clinic.name })}
                            </span>
                            <span className="line-clamp-2 text-muted-foreground">{referral.reason}</span>
                          </span>
                          <span className="flex flex-wrap content-start items-center gap-x-2 gap-y-1">
                            <StatusBadge tone={REFERRAL_TONE[status]}>{t(`status.referral.${status}`)}</StatusBadge>
                            <OverdueBadge referral={referral} overdueDays={overdueDays} clinic={clinic} />
                            <span className="w-full text-muted-foreground tabular-nums">
                              {t("referrals.lastUpdate", { date: day(at) })}
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Tabs.Content>
          );
        })}
      </Tabs.Root>
      {canSetDays && <OverdueForm days={overdueDays} onSave={setOverdueDays} />}
    </>
  );
}
