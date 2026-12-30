import Link from "next/link";
import { ChevronLeft, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Avatar } from "@/components/shared/avatar";
import { LinkButton } from "@/components/shared/link-button";
import { PetPicture } from "@/components/shared/pet-picture";
import { When } from "@/components/shared/time";
import type { ThreadRow } from "@/lib/owner/queries";
import type { Message } from "@/lib/owner/types";
import { DAY, dayKey } from "@repo/core/owner/logic";
import { MessagePhoto } from "./message-photo";
import { Composer } from "./messages";
import { StayAtEnd } from "./stay-at-end";

/** The visit's date tells two conversations about the same service apart. */
export function ThreadAbout({ thread, tz }: { thread: ThreadRow; tz: string }) {
  const t = useTranslations("owner.messages");
  return <>{t("about", { pet: thread.pet_name, clinic: thread.clinic.name })}{thread.visit_at && <>, <When at={thread.visit_at} tz={tz} /></>}</>;
}

/** Messages sent one after the other by one person belong together. A new day starts a new group. */
function group(messages: Message[], tz: string) {
  const groups: { day: string; messages: Message[] }[] = [];
  for (const m of messages) {
    const day = dayKey(m.created_at, tz);
    const last = groups.at(-1);
    if (last && last.day === day && last.messages[0].from === m.from && last.messages[0].sender_name === m.sender_name) last.messages.push(m);
    else groups.push({ day, messages: [m] });
  }
  return groups;
}

export function Conversation({ thread, me, tz, now, heading: Heading }: { thread: ThreadRow; me: string; tz: string; now: number; heading: "h1" | "h2" }) {
  const t = useTranslations("owner.messages");
  const today = dayKey(new Date(now).toISOString(), tz);
  const yesterday = new Date(Date.parse(today) - DAY).toISOString().slice(0, 10);
  const groups = group(thread.messages, tz);
  const about = thread.visit_id ? { href: `/app/visits/${thread.visit_id}`, text: t("see_visit") } : thread.estimate_id ? { href: `/app/estimates/${thread.estimate_id}`, text: t("see_estimate") } : null;

  return (
    <>
      <header className="flex items-center gap-3 border-b px-2 py-3 md:px-8 md:py-4">
        <Link href="/app/messages" className="grid size-11 shrink-0 place-items-center rounded-xl text-primary hover:bg-muted active:bg-muted lg:hidden">
          <ChevronLeft aria-hidden className="size-6" strokeWidth={1.5} /><span className="sr-only">{t("all")}</span>
        </Link>
        <PetPicture pet={thread.pet} className="max-sm:hidden" />
        <div className="min-w-0 flex-1">
          <Heading tabIndex={-1} className="truncate font-display text-xl outline-none">{thread.topic}</Heading>
          <p className="line-clamp-2 text-sm text-muted-foreground"><ThreadAbout thread={thread} tz={tz} /></p>
        </div>
        {about && <LinkButton variant="outline" href={about.href}>{about.text}</LinkButton>}
      </header>
      <p className="flex items-center gap-2 bg-warning px-4 py-2 text-sm md:px-8">
        <TriangleAlert aria-hidden className="size-4 shrink-0 text-warning-foreground" strokeWidth={1.5} />
        <span><strong className="font-semibold">{t("not_emergency")}</strong> {t("hours", { hours: thread.clinic.hours })}</span>
      </p>
      <StayAtEnd count={thread.messages.length} label={t("log", { topic: thread.topic })}>
        {!groups.length && <p className="grid h-full place-items-center text-center text-muted-foreground">{t("first_message")}</p>}
        <ol className="grid gap-6">
          {groups.map((g, i) => {
            const [first] = g.messages;
            const mine = first.from === "owner";
            return (
              <li key={first.id} className="grid gap-6">
                {g.day !== groups[i - 1]?.day && (
                  <p className="flex items-center gap-4 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                    {g.day === today ? t("today") : g.day === yesterday ? t("yesterday") : <When at={first.created_at} tz={tz} />}
                  </p>
                )}
                <div className={mine ? "flex justify-end" : "flex items-end gap-3"}>
                  {!mine && <Avatar name={first.sender_name} photo={null} className="size-10 text-base max-sm:hidden" />}
                  <div className={mine ? "grid max-w-[85%] justify-items-end gap-1 md:max-w-lg" : "grid max-w-[85%] justify-items-start gap-1 md:max-w-lg"}>
                    <p className={mine && first.sender_name === me ? "sr-only" : "text-sm font-medium"}>{mine && first.sender_name === me ? t("you") : first.sender_name}</p>
                    {g.messages.map((m) => (
                      <div key={m.id} className={mine ? "rounded-2xl rounded-br-sm bg-accent px-4 py-3 text-accent-foreground" : "rounded-2xl rounded-bl-sm bg-muted px-4 py-3"}>
                        {m.body && <p className="wrap-anywhere whitespace-pre-line">{m.body}</p>}
                        {m.photos.length > 0 && <div className={m.body ? "mt-2 flex flex-wrap gap-2" : "flex flex-wrap gap-2"}>{m.photos.map((src, n) => <MessagePhoto key={n} src={src} name={t("photo", { number: n + 1 })} />)}</div>}
                      </div>
                    ))}
                    <p className="text-xs text-muted-foreground"><When at={g.messages[g.messages.length - 1].created_at} tz={tz} as="time" /></p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </StayAtEnd>
      <Composer key={thread.id} threadId={thread.id} />
    </>
  );
}
