import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "cn";
import { ChevronLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Conversation, ThreadAbout } from "@/components/owner/conversation";
import { frame, Page } from "@/components/owner/page";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { PetPicture } from "@/components/shared/pet-picture";
import { When } from "@/components/shared/time";
import { getOwner, getThreads } from "@/lib/owner/queries";
import type { Message } from "@/lib/owner/types";
import { dayKey } from "@repo/core/owner/logic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.messages"))("title") };
}

export default async function Messages({ searchParams }: PageProps<"/app/messages">) {
  const { profile, now } = await getOwner();
  const [q, t, threads] = await Promise.all([searchParams, getTranslations("owner.messages"), getThreads()]);
  const tz = profile.timezone;
  const picked = threads.find((x) => x.id === q.thread);
  // A conversation counts once it has a message, so opening one and leaving adds nothing to the list.
  const started = threads.filter((x) => x.messages.length > 0 || x === picked);
  // A wide screen has room for both, so it shows the newest one until another is picked. A phone shows the list.
  const shown = picked ?? started[0];
  if (!shown)
    return (
      <Page title={t("title")} back={{ href: "/app/more", label: t("back") }}>
        <Empty title={t("empty")} action={<LinkButton href="/app/check">{t("start")}</LinkButton>}>{t("empty_body")}</Empty>
      </Page>
    );

  const preview = (m?: Message) => m && `${m.from === "owner" ? `${t("you")}: ` : ""}${m.body || t("photos", { count: m.photos.length })}`;
  const Title = picked ? "h2" : "h1";
  return (
    // As tall as the screen between the menus, so only the messages scroll and the box to write in stays in place.
    <main className={cn(frame, "h-[calc(100dvh-8rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-112 max-md:px-0 md:h-[calc(100dvh-5rem)] md:pb-8")}>
      <div className="grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden bg-card md:rounded-3xl lg:grid-cols-[minmax(18rem,24rem)_minmax(0,1fr)]">
        <section className={cn("flex min-h-0 flex-col bg-background lg:bg-muted", picked && "max-lg:hidden")}>
          <header className="px-4 pt-3 pb-4 md:px-6">
            <Link href="/app/more" className="-ml-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline active:text-primary-hover"><ChevronLeft aria-hidden className="size-5" strokeWidth={1.5} />{t("back")}</Link>
            <Title tabIndex={-1} className="font-display text-[1.75rem] leading-9 outline-none">{t("title")}</Title>
          </header>
          <ul className="grid min-h-0 grid-cols-[minmax(0,1fr)] content-start gap-1 overflow-y-auto px-2 pb-4">
            {started.map((x) => {
              const last = x.messages.at(-1);
              return (
                <li key={x.id}>
                  <Link
                    href={`/app/messages?thread=${x.id}`}
                    aria-current={x === shown ? "true" : undefined}
                    className={cn("flex items-start gap-3 rounded-2xl p-3 hover:bg-muted focus-visible:-outline-offset-2 active:bg-muted lg:hover:bg-border lg:active:bg-border md:p-4", x === shown && (picked ? "bg-card lg:hover:bg-card" : "lg:bg-card lg:hover:bg-card"))}
                  >
                    <PetPicture pet={x.pet} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate font-semibold">{x.topic}</span>
                        {last && <span className="shrink-0 text-xs text-muted-foreground"><When at={last.created_at} tz={tz} as={dayKey(last.created_at, tz) === dayKey(new Date(now).toISOString(), tz) ? "time" : "date"} /></span>}
                      </span>
                      <span className="block truncate text-sm text-muted-foreground"><ThreadAbout thread={x} tz={tz} /></span>
                      <span className="block truncate text-sm">{preview(last)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
        <section className={cn("flex min-h-0 min-w-0 flex-col", !picked && "max-lg:hidden")}>
          <Conversation thread={shown} me={profile.full_name} tz={tz} now={now} heading={picked ? "h1" : "h2"} />
        </section>
      </div>
    </main>
  );
}
