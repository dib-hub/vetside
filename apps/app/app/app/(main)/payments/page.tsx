import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "cn";
import { getTranslations } from "next-intl/server";
import { Page } from "@/components/owner/page";
import { Columns } from "@/components/shared/columns";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { List, ListRow } from "@/components/shared/list";
import { Money } from "@/components/shared/money";
import { Section } from "@/components/shared/section";
import { textLink } from "@/components/shared/text-link";
import { When } from "@/components/shared/time";
import { RemoveCard } from "@/components/owner/remove-card";
import { Status } from "@/components/shared/status";
import { getOwner, getPayments } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.payments"))("title") };
}

export default async function Payments() {
  const { profile } = await getOwner();
  const [t, { payments, cards }] = await Promise.all([getTranslations("owner.payments"), getPayments()]);
  const owed = payments.filter((p) => p.payable);
  return (
    <Page title={t("title")} back={{ href: "/app/more", label: t("back") }}>
      <Columns lead={cards.length > 0}>
        {payments.length ? (
          <List>
            {payments.map((p) => (
              <li key={p.id} className="grid gap-2 py-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-medium">{p.description}</p>
                    <p className="text-sm text-muted-foreground">{t(p.kind)}, {p.pet_name}, {p.clinic_name}</p>
                    <p className="text-sm text-muted-foreground"><When at={p.created_at} tz={profile.timezone} /></p>
                  </div>
                  <div className="grid justify-items-end gap-2">
                    <span className="font-semibold">{p.kind === "refund" && "−"}<Money cents={p.amount_cents} currency={p.currency} /></span>
                    <Status value={p.status} />
                  </div>
                </div>
                {owed.includes(p) && <LinkButton variant={p === owed[0] ? "default" : "outline"} href={`/app/visits/${p.visit_id}`} className="justify-self-start">{t("pay_now")}</LinkButton>}
                {p.estimate_id && <Link href={`/app/estimates/${p.estimate_id}`} className={cn(textLink, "justify-self-start")}>{t("see_estimate")}<span className="sr-only"> {p.description}</span></Link>}
                {p.receipt_url && <a href={p.receipt_url} target="_blank" rel="noreferrer" className={cn(textLink, "justify-self-start")}>{t("receipt")}<span className="sr-only"> {p.description}</span></a>}
              </li>
            ))}
          </List>
        ) : (
          <Empty title={t("empty")} action={<LinkButton href="/app/book">{t("book")}</LinkButton>}>{t("empty_body")}</Empty>
        )}
        {cards.length > 0 && (
          <Section title={t("cards")}>
            <List>
              {cards.map((c) => (
                <ListRow key={c.id}>
                  <div>
                    <p className="font-medium tabular-nums">{t("card", { brand: c.brand, last4: c.last4 })}</p>
                    <p className="text-sm text-muted-foreground tabular-nums">{c.clinic_name}</p>
                  </div>
                  <RemoveCard id={c.id} name={t("card", { brand: c.brand, last4: c.last4 })} chargedAt={c.charged_at} tz={profile.timezone} />
                </ListRow>
              ))}
            </List>
            <p className="text-sm text-muted-foreground">{t("stripe_note")}</p>
          </Section>
        )}
      </Columns>
    </Page>
  );
}
