import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Page } from "@/components/owner/page";
import { Column, Columns } from "@/components/shared/columns";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { List } from "@/components/shared/list";
import { Section } from "@/components/shared/section";
import { ReminderItem } from "@/components/owner/agenda";
import { daysUntil } from "@repo/core/owner/logic";
import { getOwner, getReminders, type ReminderRow } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.reminders"))("title") };
}

export default async function Reminders() {
  const { now, profile } = await getOwner();
  const [t, reminders] = await Promise.all([getTranslations("owner.reminders"), getReminders()]);
  const tz = profile.timezone;
  const open = reminders.filter((r) => r.status === "due");
  const groups = [
    ["overdue", open.filter((r) => daysUntil(r.due_at, now, tz) < 0)],
    ["due", open.filter((r) => daysUntil(r.due_at, now, tz) >= 0)],
    ["done", reminders.filter((r) => r.status === "done").reverse()],
  ] as const;
  const section = ([group, rows]: readonly ["overdue" | "due" | "done", ReminderRow[]]) =>
    rows.length > 0 && (
      <Section key={group} title={t(group)}>
        <List className="@container">{rows.map((r) => <ReminderItem key={r.id} reminder={r} now={now} tz={tz} snooze />)}</List>
      </Section>
    );

  return (
    <Page title={t("title")} back={{ href: "/app/more", label: t("back") }}>
      {!reminders.length && <Empty title={t("empty")} action={<LinkButton href="/app/pets">{t("see_pets")}</LinkButton>}>{t("empty_body")}</Empty>}
      <Columns lead={groups[2][1].length > 0 && groups.some(([group, rows]) => group !== "done" && rows.length > 0)}>
        <Column className="gap-12">{groups.slice(0, 2).map(section)}</Column>
        <Column>{groups.slice(2).map(section)}</Column>
      </Columns>
    </Page>
  );
}
