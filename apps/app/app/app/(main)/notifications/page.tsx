import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Page } from "@/components/owner/page";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { List } from "@/components/shared/list";
import { When } from "@/components/shared/time";
import { MarkAllRead, NoticeLink } from "@/components/owner/notifications";
import { getNotifications, getOwner } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.notifications"))("title") };
}

export default async function Notifications() {
  const { profile, unread } = await getOwner();
  const [t, list] = await Promise.all([getTranslations("owner.notifications"), getNotifications()]);
  return (
    <Page title={t("title")} action={unread > 0 && <div><MarkAllRead /></div>}>
      {list.length ? (
        <List>
          {list.map((n) => (
            <li key={n.id}>
              <NoticeLink id={n.id} href={n.href} className="flex min-h-14 -mx-4 items-start gap-3 rounded-xl px-4 py-4 hover:bg-muted active:bg-muted focus-visible:-outline-offset-2">
                <span aria-hidden className={n.read_at ? "mt-2 size-2" : "mt-2 size-2 rounded-full bg-primary"} />
                <span className="lg:flex lg:flex-1 lg:items-center lg:justify-between lg:gap-6">
                  <span className={n.read_at ? "block" : "block font-semibold"}>{t(n.kind, n.payload)}{!n.read_at && <span className="sr-only"> ({t("unread")})</span>}</span>
                  <span className="block text-sm text-muted-foreground"><When at={n.created_at} tz={profile.timezone} as="stamp" /></span>
                </span>
              </NoticeLink>
            </li>
          ))}
        </List>
      ) : (
        <Empty title={t("empty")} action={<LinkButton variant="outline" href="/app/settings">{t("settings")}</LinkButton>}>{t("empty_body")}</Empty>
      )}
    </Page>
  );
}
