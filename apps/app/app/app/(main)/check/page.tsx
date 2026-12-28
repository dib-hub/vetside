import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Fresh } from "@/components/shared/fresh";
import { CheckFlow } from "@/components/owner/check-flow";
import { Page } from "@/components/owner/page";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { canAnswer } from "@repo/core/owner/logic";
import { getAnswers, getLinkedClinics, getOwner, getPets, getRedFlags, getVisit } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.check"))("title") };
}

export default async function CheckPage({ searchParams }: PageProps<"/app/check">) {
  const { now } = await getOwner();
  const [{ pet, visit: visitId, again }, t, pets, flags, clinics] = await Promise.all([searchParams, getTranslations("owner.check"), getPets(), getRedFlags(), getLinkedClinics()]);
  const visit = typeof visitId === "string" ? await getVisit(visitId) : null;
  // Answers for a visit are only about that visit's pet, and only until it starts.
  if (visitId && !(visit && !visit.pet.deceased_at && canAnswer(visit, now))) redirect(visit ? `/app/visits/${visit.id}` : "/app/visits");
  const living = pets.filter((p) => !p.deceased_at);
  if (!living.length)
    return <Page title={t("title")}><Empty title={t("no_pets")} action={<LinkButton href="/app/pets/new">{t("add_pet")}</LinkButton>}>{t("no_pets_body")}</Empty></Page>;
  const only = living.length === 1 && !pet ? living[0].id : undefined;
  return <Fresh on={`${pet}/${visitId}/${again}`}><CheckFlow pets={living} flags={flags} clinics={clinics} initialPet={living.find((p) => p.id === (visit?.pet_id ?? pet))?.id ?? only} visitId={visit?.id ?? null} saved={visit && (await getAnswers(visit.id))} /></Fresh>;
}
