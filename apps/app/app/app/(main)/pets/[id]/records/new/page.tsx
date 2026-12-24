import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Page } from "@/components/owner/page";
import { Columns } from "@/components/shared/columns";
import { Section } from "@/components/shared/section";
import { RecordQueue } from "@/components/owner/record-review";
import { RecordUpload } from "@/components/owner/record-upload";
import { getOwner, getPet, getReview } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.records"))("title") };
}

export default async function NewRecord({ params }: PageProps<"/app/pets/[id]/records/new">) {
  await getOwner();
  const { id } = await params;
  const [t, detail, review] = await Promise.all([getTranslations("owner.records"), getPet(id), getReview(id)]);
  if (!detail) notFound();
  return (
    <Page title={t("title")} intro={t("intro", { name: detail.pet.name })} back={{ href: `/app/pets/${id}?tab=records`, label: detail.pet.name }}>
      <Columns>
        <RecordUpload petId={id} quiet={review.some((r) => r.record.status === "review")} />
        {review.length > 0 && <Section title={t("waiting")}><RecordQueue petId={id} queue={review} /></Section>}
      </Columns>
    </Page>
  );
}
