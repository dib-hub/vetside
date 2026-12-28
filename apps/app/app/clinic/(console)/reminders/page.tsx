import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ReminderScreen } from "@/components/clinic/reminders/reminder-screen";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { getReminderData } from "@/lib/clinic/reminder-data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("reminders") };
}

export default function RemindersPage() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="reminders.view" screen="reminders">
        <Reminders />
      </StaffOnly>
    </Suspense>
  );
}

async function Reminders() {
  const [data, t] = await Promise.all([getReminderData(), getTranslations()]);
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <ScreenHeader title={t("console.screens.reminders")} about={t("reminders.about")} />
      <ReminderScreen {...data} />
    </div>
  );
}
