"use client";

import { InboxIcon, MessageSquareIcon, SearchXIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import type { Template, Thread, Visit } from "@/lib/clinic/data";
import { THREAD_FILTERS, threadsFor } from "@/lib/clinic/messages";
import { fillTemplate } from "@/lib/clinic/template";
import { cn } from "@/lib/utils";
import { Filter, type Option, useUrlFilters } from "../filter";
import { useVisits } from "../schedule-context";
import { useTabList } from "../tab-data";
import { type Draft, EMPTY_DRAFT } from "./reply-form";
import { ThreadLink } from "./thread-link";
import { ThreadView } from "./thread-view";

export type InboxClinic = { name: string; now: string; timeZone: string };

/** The list of conversations and the one that is open. Narrow screens show one of the two. */
export function Inbox({
  saved,
  visits: savedVisits,
  savedReplies,
  autoReply,
  people,
  viewerId,
  canSend,
  clinic,
}: {
  saved: Thread[];
  /** Those that the conversations are about. */
  visits: Visit[];
  savedReplies: Template[];
  autoReply?: Template;
  people: Option[];
  viewerId: string;
  canSend: boolean;
  clinic: InboxClinic;
}) {
  const t = useTranslations();
  const [searchParams, setFilters] = useUrlFilters();
  const [threads, saveThread] = useTabList("threads", saved);
  const [visits] = useVisits(savedVisits);
  // Kept per conversation, so switching to another one does not lose a half-typed reply.
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const threadHeading = useRef<HTMLHeadingElement>(null);

  const show = searchParams.get("show");
  const openId = searchParams.get("thread");
  const open = threads.find(({ id }) => id === openId);
  const matching = threadsFor(threads, show, viewerId);
  // The open one stays in the list when reading or assigning it takes it out of the filter.
  const listed = threadsFor(threads, null, viewerId).filter(
    (thread) => matching.includes(thread) || (thread === open && matching.length > 0),
  );

  const lastOpenId = useRef(openId);
  useEffect(() => {
    if (lastOpenId.current === openId) return;
    const listItem = document.getElementById(`thread-${lastOpenId.current}`);
    (openId ? threadHeading.current : (listItem ?? document.getElementById("show-filter")))?.focus();
    lastOpenId.current = openId;
  }, [openId]);

  const hrefOf = (threadId: string | null) => {
    const params = new URLSearchParams(searchParams);
    if (threadId) params.set("thread", threadId);
    else params.delete("thread");
    return `/clinic/messages${params.size > 0 ? `?${params}` : ""}`;
  };

  if (threads.length === 0) {
    return (
      <StateMessage heading="h2" icon={InboxIcon} title={t("inbox.empty.title")} body={t("inbox.empty.body")}>
        <Button asChild>
          <Link href="/clinic">{t("common.backToToday")}</Link>
        </Button>
      </StateMessage>
    );
  }

  return (
    <div className="@container">
      <div className="grid items-start gap-x-8 gap-y-6 @2xl:grid-cols-[17rem_minmax(0,1fr)] @4xl:grid-cols-[20rem_minmax(0,1fr)]">
        <section aria-label={t("inbox.list")} className={cn("flex min-w-0 flex-col gap-4", openId && "hidden @2xl:flex")}>
          {autoReply && (
            <div className="rounded-md bg-muted p-4 text-sm text-foreground">
              <p className="font-medium">{t("inbox.closed.title")}</p>
              <p>{t("inbox.closed.body")}</p>
              <p className="mt-2 whitespace-pre-line">
                {fillTemplate(autoReply.body, {
                  clinic_name: clinic.name,
                  owner_name: t("setup.templates.fields.owner_name"),
                  pet_name: t("setup.templates.fields.pet_name"),
                  visit_time: t("setup.templates.fields.visit_time"),
                  link: t("setup.templates.fields.link"),
                })}
              </p>
            </div>
          )}
          <div className="flex">
            <Filter
              id="show-filter"
              label={t("inbox.show")}
              allLabel={t("inbox.all")}
              options={THREAD_FILTERS.map((id) => ({ id, name: t(`inbox.filters.${id}`) }))}
              value={show ?? ""}
              onChange={(value) => setFilters({ show: value })}
            />
          </div>
          {listed.length === 0 ? (
            <StateMessage heading="h2" icon={SearchXIcon} title={t("inbox.noMatch.title")} body={t("inbox.noMatch.body")}>
              <Button
                variant="outline"
                onClick={() => {
                  setFilters({ show: "" });
                  document.getElementById("show-filter")?.focus();
                }}
              >
                {t("inbox.noMatch.showAll")}
              </Button>
            </StateMessage>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {listed.map((thread) => (
                <li key={thread.id}>
                  <ThreadLink
                    thread={thread}
                    href={hrefOf(thread.id)}
                    isCurrent={thread === open}
                    people={people}
                    clinic={clinic}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className={cn("min-w-0", !openId && "hidden @2xl:block")}>
          {open ? (
            <ThreadView
              key={open.id}
              thread={open}
              visit={visits.find(({ id }) => id === open.visitId)}
              headingRef={threadHeading}
              backHref={hrefOf(null)}
              savedReplies={savedReplies}
              people={people}
              viewerId={viewerId}
              canSend={canSend}
              clinic={clinic}
              draft={drafts[open.id] ?? EMPTY_DRAFT}
              onDraft={(changes) =>
                setDrafts((previous) => ({ ...previous, [open.id]: { ...EMPTY_DRAFT, ...previous[open.id], ...changes } }))
              }
              onSave={saveThread}
            />
          ) : (
            <StateMessage
              heading="h2"
              headingRef={threadHeading}
              icon={openId ? SearchXIcon : MessageSquareIcon}
              title={t(openId ? "inbox.missing.title" : "inbox.choose.title")}
              body={t(openId ? "inbox.missing.body" : "inbox.choose.body")}
            >
              {openId && (
                <Button asChild>
                  <Link href={hrefOf(null)}>{t("inbox.back")}</Link>
                </Button>
              )}
            </StateMessage>
          )}
        </div>
      </div>
    </div>
  );
}
