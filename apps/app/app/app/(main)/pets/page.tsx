import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PetCard } from "@/components/owner/pet-card";
import { Page } from "@/components/owner/page";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { Section } from "@/components/shared/section";
import { getOwner, getPets, type PetSummary } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.pets"))("title") };
}

export default async function Pets() {
  const { now } = await getOwner();
  const [t, pets] = await Promise.all([getTranslations("owner.pets"), getPets()]);
  const living = pets.filter((p) => !p.deceased_at);
  const remembered = pets.filter((p) => p.deceased_at);
  const rows = (list: PetSummary[]) => (
    <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-8 xl:grid-cols-4">{list.map((p) => <li key={p.id}><PetCard pet={p} now={now} /></li>)}</ul>
  );
  return (
    <Page title={t("title")} action={living.length > 0 && <LinkButton variant="outline" href="/app/pets/new">{t("add")}</LinkButton>}>
      {living.length ? rows(living) : <Empty title={t("empty")} action={<LinkButton href="/app/pets/new">{t("add_first")}</LinkButton>}>{t("empty_body")}</Empty>}
      {remembered.length > 0 && <Section title={t("remembered")}>{rows(remembered)}</Section>}
    </Page>
  );
}
