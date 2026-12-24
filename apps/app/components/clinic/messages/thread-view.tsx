import { ArrowLeftIcon, ImageIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { SelectField } from "@/components/shared/form-fields";
import { StatusBadge, VISIT_TONE } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Message, Template, Thread, Visit } from "@/lib/clinic/data";
import { unreadIn } from "@/lib/clinic/messages";
import { cn } from "@/lib/utils";
import type { Option } from "../filter";
import { useStartTime } from "../visit-time";
import type { InboxClinic } from "./inbox";
import { type Draft, ReplyForm } from "./reply-form";
import { openWithoutLoading, useAuthor } from "./thread-link";

const LINK =
  "inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium text-primary outline-none hover:text-primary-hover hover:underline focus-visible:ring-2 focus-visible:ring-ring active:text-foreground";

/** One conversation with its owner, what it is about and the reply. Opening it marks it as read for the team. */
export function ThreadView({
  thread,
  visit,
  headingRef,
  backHref,
  savedReplies,
  people,
  viewerId,
  canSend,
  clinic,
  draft,
  onDraft,
  onSave,
}: {
  thread: Thread;
  visit?: Visit;
  headingRef: React.Ref<HTMLHeadingElement>;
  backHref: string;
  savedReplies: Template[];
  people: Option[];
  viewerId: string;
  canSend: boolean;
  clinic: InboxClinic;
  draft: Draft;
  onDraft: (changes: Partial<Draft>) => void;
  onSave: (thread: Thread) => void;
}) {
  const t = useTranslations("inbox");
  const tStatus = useTranslations("status.visit");
  const startTime = useStartTime();
  const { now, timeZone } = clinic;
  const { petName, ownerName, patientId, followUpId, assigneeId, messages } = thread;
  const visitTime = visit && startTime(visit, timeZone, true);

  const staysUnread = useRef(false);
  const lastFromOwner = messages.findLast(({ from }) => from === "owner");

  // Someone who can only read cannot answer either, so for the team it stays unread.
  useEffect(() => {
    if (canSend && !staysUnread.current && unreadIn(thread) > 0) onSave({ ...thread, readAt: now });
  }, [thread, onSave, now, canSend]);

  function markUnread() {
    if (!lastFromOwner) return;
    staysUnread.current = true;
    onSave({ ...thread, readAt: new Date(Date.parse(lastFromOwner.sentAt) - 1).toISOString() });
    window.history.pushState(null, "", backHref);
  }

  function reply({ body, photos }: Draft) {
    const message: Message = { id: crypto.randomUUID(), from: "staff", staffId: viewerId, sentAt: now, body, photos };
    onSave({ ...thread, readAt: now, messages: [...messages, message] });
  }

  return (
    <article aria-labelledby="thread-title" className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 border-b border-border pb-4">
        <Link href={backHref} onNavigate={openWithoutLoading(backHref)} className={cn(LINK, "self-start @2xl:hidden")}>
          <ArrowLeftIcon aria-hidden strokeWidth={1.5} className="size-4" />
          {t("back")}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <h2 id="thread-title" ref={headingRef} tabIndex={-1} className="scroll-mt-20 font-display text-xl outline-none">
              {petName}
            </h2>
            <p>{ownerName}</p>
            <div className="flex flex-wrap gap-x-6">
              <Link href={`/clinic/patients/${patientId}`} className={LINK}>
                {t("openPatient")}
              </Link>
              {visit && (
                <span className="flex flex-wrap items-center gap-x-2">
                  <Link href={`/clinic/visits/${visit.id}`} className={LINK}>
                    {t("openVisit", { time: visitTime ?? "" })}
                  </Link>
                  <StatusBadge tone={VISIT_TONE[visit.status]}>{tStatus(visit.status)}</StatusBadge>
                </span>
              )}
              {followUpId && (
                <Link href={`/clinic/follow-ups#follow-up-${followUpId}`} className={LINK}>
                  {t("openFollowUp")}
                </Link>
              )}
            </div>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-52">
            <SelectField
              label={t("assignedTo")}
              value={assigneeId ?? ""}
              disabled={!canSend}
              onChange={(event) => onSave({ ...thread, assigneeId: event.target.value || null })}
            >
              <option value="">{t("nobody")}</option>
              {people.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </SelectField>
            {canSend && lastFromOwner && (
              <Button variant="outline" onClick={markUnread}>
                {t("markUnread")}
              </Button>
            )}
          </div>
        </div>
      </header>
      <ol className="flex flex-col gap-4">
        {messages.map((message) => (
          <MessageItem key={message.id} message={message} ownerName={ownerName} people={people} timeZone={timeZone} />
        ))}
      </ol>
      {canSend ? (
        <ReplyForm
          draft={draft}
          onDraft={onDraft}
          onSend={reply}
          savedReplies={savedReplies}
          names={{ owner_name: ownerName, pet_name: petName, clinic_name: clinic.name, visit_time: visitTime }}
        />
      ) : (
        <p className="border-t border-border pt-6 text-muted-foreground">{t("readOnly")}</p>
      )}
    </article>
  );
}

function MessageItem({
  message,
  ownerName,
  people,
  timeZone,
}: {
  message: Message;
  ownerName: string;
  people: Option[];
  timeZone: string;
}) {
  const t = useTranslations("inbox");
  const format = useFormatter();
  const authorOf = useAuthor(ownerName, people);
  const { from, sentAt, body, photos } = message;
  return (
    <li className={cn("flex w-fit max-w-[min(100%,36rem)] flex-col gap-1", from !== "owner" && "items-end self-end")}>
      <p className="text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{authorOf(message)}</span>{" "}
        <time dateTime={sentAt} className="tabular-nums">
          {format.dateTime(new Date(sentAt), {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
            timeZone,
            timeZoneName: "short",
          })}
        </time>
      </p>
      <div
        className={cn(
          "flex min-w-0 flex-col gap-3 rounded-lg px-4 py-3",
          from === "owner" && "border border-border bg-card text-card-foreground",
          from === "staff" && "bg-secondary text-secondary-foreground",
          from === "auto_reply" && "border border-dashed border-input bg-muted text-sm text-foreground",
        )}
      >
        {body && <p className="wrap-break-word whitespace-pre-line">{body}</p>}
        {photos.length > 0 && (
          <ul className="flex flex-wrap gap-3">
            {photos.map(({ name, url }, index) => (
              <li key={index}>
                {url ? (
                  <Image src={url} alt={name} width={160} height={160} unoptimized className="size-40 rounded-md object-cover" />
                ) : (
                  // shortcut: names the photo only, show it through a short-lived address when storage exists.
                  <span className="flex min-h-11 items-center gap-2 rounded-md border border-border bg-muted px-3 text-sm wrap-anywhere text-foreground">
                    <ImageIcon aria-hidden strokeWidth={1.5} className="size-5 shrink-0" />
                    {t("photoInStorage", { name })}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {from === "auto_reply" && <p className="text-sm text-muted-foreground">{t("autoReplyAbout")}</p>}
    </li>
  );
}
