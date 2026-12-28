import type { Metadata } from "next";
import { CalendarPlus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { canPay } from "@/components/owner/agenda";
import { Page } from "@/components/owner/page";
import { ComingUp, NextVisit, PastVisits } from "@/components/owner/visit-list";
import { Columns } from "@/components/shared/columns";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { Panel } from "@/components/shared/panel";
import { Section } from "@/components/shared/section";
import { isUpcoming, leadVisit } from "@repo/core/owner/logic";
import { getOwner, getVisits } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.visits"))("title") };
}

export default async function Visits() {
  const { now, profile } = await getOwner();
  const [t, visits] = await Promise.all([getTranslations("owner.visits"), getVisits()]);
  const upcoming = visits.filter((v) => isUpcoming(v, now));
  const past = visits.filter((v) => !upcoming.includes(v)).reverse();
  const next = leadVisit(upcoming, now);
  const later = upcoming.filter((v) => v !== next);
  const tz = profile.timezone;
  const book = <LinkButton variant={next && canPay(next) ? "outline" : "default"} href="/app/book"><CalendarPlus aria-hidden strokeWidth={1.5} />{t("book")}</LinkButton>;
  return (
    <Page title={t("title")} action={visits.length > 0 && book}>
      {!visits.length && <Empty title={t("empty")} action={book}>{t("empty_body")}</Empty>}
      {next ? <NextVisit visit={next} now={now} tz={tz} /> : visits.length > 0 && <Panel><p className="font-display text-[1.75rem] leading-9">{t("none_booked")}</p><p className="mt-2 text-muted-foreground">{t("none_booked_body")}</p></Panel>}
      <Columns lead={later.length > 0 && past.length > 0}>
        {later.length > 0 && <Section title={t("upcoming")}><ComingUp visits={later} now={now} tz={tz} /></Section>}
        {past.length > 0 && <Section title={t("past")}><PastVisits visits={past} tz={tz} /></Section>}
      </Columns>
    </Page>
  );
}
