import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Page } from "@/components/owner/page";
import { LinkRow, List } from "@/components/shared/list";
import { getOwner } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.nav"))("more") };
}

const links = ["reminders", "messages", "payments", "share", "household", "settings"] as const;

export default async function More() {
  const { profile } = await getOwner();
  const t = await getTranslations("owner.nav");
  return (
    <Page title={t("more")}>
      <List cards className="lg:*:transition-transform lg:*:duration-200 lg:*:ease-out lg:*:hover:-translate-y-0.5">
        {links.map((l) => (
          <li key={l}>
            <LinkRow href={`/app/${l}`}>
              <span className="block font-medium">{t(l)}</span>
              <span className="block text-sm text-muted-foreground">{t(`${l}_note`)}</span>
            </LinkRow>
          </li>
        ))}
      </List>
      <p className="wrap-anywhere text-muted-foreground">{t("signed_in", { name: profile.full_name, email: profile.email })}</p>
    </Page>
  );
}
