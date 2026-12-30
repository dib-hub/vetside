"use client";

import { useTranslations } from "next-intl";
import { completeReminder, snoozeReminder } from "@/lib/actions/owner";
import type { Reminder } from "@/lib/owner/types";
import { ActionButton } from "@/components/shared/action-button";
import { LinkButton } from "@/components/shared/link-button";

/** `strong` is for what is already late. */
export function ReminderAction({ reminder, strong }: { reminder: Reminder; strong: boolean }) {
  const t = useTranslations("owner.reminders");
  return (
    <LinkButton variant={strong ? "outline" : "link"} size={strong ? "default" : "flush"} href={`/app/book?pet=${reminder.pet_id}&mode=in_person&reminder=${reminder.id}`}>
      {t("book")}
      <span className="sr-only"> {reminder.title}</span>
    </LinkButton>
  );
}

export function SnoozeButton({ id, title, snoozed }: { id: string; title: string; snoozed: boolean }) {
  const t = useTranslations("owner.reminders");
  return <ActionButton variant="link" size="flush" label={<>{t(snoozed ? "unsnooze" : "snooze")}<span className="sr-only"> {title}</span></>} action={() => snoozeReminder(id, !snoozed)} message={t(snoozed ? "unsnoozed" : "snoozed")} />;
}

/** For a vaccine or check given somewhere else, and its undo. */
export function DoneButton({ id, title, done }: { id: string; title: string; done: boolean }) {
  const t = useTranslations("owner.reminders");
  return <ActionButton variant="link" size="flush" label={<>{t(done ? "not_done" : "mark_done")}<span className="sr-only"> {title}</span></>} action={() => completeReminder(id, !done)} message={t(done ? "marked_open" : "marked_done")} />;
}
