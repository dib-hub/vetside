import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { IntakeQueue } from "@/components/clinic/intake/intake-queue";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { getClinic, getVets, getVisits } from "@/lib/clinic/data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("intake") };
}

export default function IntakePage() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="intake.view" screen="intake">
        <Intakes />
      </StaffOnly>
    </Suspense>
  );
}

async function Intakes() {
  const [t, visits, vets, { timezone }] = await Promise.all([
    getTranslations(),
    getVisits({ statuses: ["booked", "checked_in"] }),
    getVets(),
    getClinic(),
  ]);
  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ScreenHeader title={t("console.screens.intake")} about={t("intake.queueAbout")} />
      <IntakeQueue visits={visits} vets={vets} timeZone={timezone} />
    </div>
  );
}
