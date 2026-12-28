import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Page } from "@/components/owner/page";
import { AddItem } from "@/components/owner/edit-item";
import { Column, Columns } from "@/components/shared/columns";
import { Fresh } from "@/components/shared/fresh";
import { RecordQueue } from "@/components/owner/record-review";
import { RecordUpload } from "@/components/owner/record-upload";
import { RECORD_ITEM_KINDS } from "@repo/core";
import { getOwner, getPet, getReview } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.records"))("title") };
}

export default async function NewRecord({ params, searchParams }: PageProps<"/app/pets/[id]/records/new">) {
  await getOwner();
  const [{ id }, { kind }] = await Promise.all([params, searchParams]);
  const [t, detail, review] = await Promise.all([getTranslations("owner.records"), getPet(id), getReview(id)]);
  if (!detail) notFound();
  return (
    <Page title={t("title")} intro={t("intro", { name: detail.pet.name })} back={{ href: `/app/pets/${id}?tab=records`, label: detail.pet.name }}>
      <Fresh>
        <Columns>
          <Column>
            <RecordUpload petId={id} quiet={review.some((r) => r.record.status === "review")} />
            <AddItem petId={id} kind={RECORD_ITEM_KINDS.find((k) => k === kind)} />
          </Column>
          <RecordQueue petId={id} queue={review} />
        </Columns>
      </Fresh>
    </Page>
  );
}
