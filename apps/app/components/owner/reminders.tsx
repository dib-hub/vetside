"use client";

import { useTranslations } from "next-intl";
import { snoozeReminder } from "@/lib/actions/owner";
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

export function SnoozeButton({ id, title }: { id: string; title: string }) {
  const t = useTranslations("owner.reminders");
  return <ActionButton variant="link" size="flush" label={<>{t("snooze")}<span className="sr-only"> {title}</span></>} action={() => snoozeReminder(id)} message={t("snoozed")} />;
}
