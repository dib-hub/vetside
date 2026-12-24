import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { VisitItem } from "@/components/owner/agenda";
import { Page } from "@/components/owner/page";
import { Columns } from "@/components/shared/columns";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { List } from "@/components/shared/list";
import { Section } from "@/components/shared/section";
import { isUpcoming } from "@repo/core/owner/logic";
import { getOwner, getVisits, type VisitRow } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.visits"))("title") };
}

export default async function Visits() {
  const { now, profile } = await getOwner();
  const [t, visits] = await Promise.all([getTranslations("owner.visits"), getVisits()]);
  const upcoming = visits.filter((v) => isUpcoming(v, now));
  const past = visits.filter((v) => !upcoming.includes(v)).reverse();
  const rows = (list: VisitRow[]) => <List className="@container">{list.map((v) => <VisitItem key={v.id} visit={v} now={now} tz={profile.timezone} />)}</List>;
  const book = <LinkButton href="/app/book">{t("book")}</LinkButton>;
  return (
    <Page title={t("title")} action={visits.length > 0 && book}>
      {!visits.length && <Empty title={t("empty")} action={book}>{t("empty_body")}</Empty>}
      <Columns>
        {upcoming.length > 0 && <Section title={t("upcoming")}>{rows(upcoming)}</Section>}
        {past.length > 0 && <Section title={t("past")}>{rows(past)}</Section>}
      </Columns>
    </Page>
  );
}
