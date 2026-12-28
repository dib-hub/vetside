import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ProtocolScreen } from "@/components/clinic/reminders/protocol-editor";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { getReminderData } from "@/lib/clinic/reminder-data";

type Props = PageProps<"/clinic/reminders/[id]">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("protocol") };
}

export default function ProtocolPage({ params }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="reminders.view" screen="reminders">
        <Protocol params={params} />
      </StaffOnly>
    </Suspense>
  );
}

async function Protocol({ params }: Pick<Props, "params">) {
  const [{ id }, data] = await Promise.all([params, getReminderData()]);
  return <ProtocolScreen id={id} {...data} />;
}
