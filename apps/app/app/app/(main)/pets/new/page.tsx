import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Page } from "@/components/owner/page";
import { Panel } from "@/components/shared/panel";
import { Fresh } from "@/components/shared/fresh";
import { NewPet } from "@/components/owner/pet-form";
import { getOwner } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.pets"))("new_title") };
}

export default async function NewPetPage() {
  const { profile } = await getOwner();
  const t = await getTranslations("owner.pets");
  return (
    <Page title={t("new_title")} back={{ href: "/app/pets", label: t("title") }}>
      <Panel><Fresh><NewPet unit={profile.weight_unit} /></Fresh></Panel>
    </Page>
  );
}
