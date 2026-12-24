import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { VcprTracker } from "@/components/clinic/vcpr/vcpr-tracker";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getPatients, getRules, getVcprEvents } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { toSummary } from "@/lib/clinic/patient-search";
import { vcprValidity } from "@/lib/clinic/vcpr";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("vcpr") };
}

export default function VcprPage() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="vcpr.view" screen="vcpr">
        <Tracker />
      </StaffOnly>
    </Suspense>
  );
}

async function Tracker() {
  const [viewer, { now, timezone }, patients, rules, exams, t] = await Promise.all([
    getStaff(),
    getClinic(),
    getPatients(),
    getRules(),
    getVcprEvents(),
    getTranslations(),
  ]);
  const today = dateInZone(now, timezone);
  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ScreenHeader title={t("console.screens.vcpr")} about={t("vcprTracker.about")} />
      <VcprTracker
        patients={patients.map((patient) => ({
          ...toSummary(patient),
          region: patient.region,
          validity: vcprValidity(rules, patient.region, today),
        }))}
        exams={exams}
        today={today}
        canRemind={can(viewer, "vcpr.remind")}
      />
    </div>
  );
}
