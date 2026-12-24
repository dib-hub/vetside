import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { NewProtocol } from "@/components/clinic/reminders/protocol-editor";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { getReminderData } from "@/lib/clinic/reminder-data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("new-protocol") };
}

export default function NewProtocolPage() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="reminders.draft" screen="new-protocol">
        <Editor />
      </StaffOnly>
    </Suspense>
  );
}

async function Editor() {
  const [data, t] = await Promise.all([getReminderData(), getTranslations()]);
  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ScreenHeader
        title={t("console.screens.new-protocol")}
        about={t("reminders.approval.notVet")}
        back={{ href: "/clinic/reminders", label: t("reminders.back") }}
      />
      <NewProtocol {...data} />
    </div>
  );
}
