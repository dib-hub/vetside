import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PatientList } from "@/components/clinic/patient-list";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getPatients } from "@/lib/clinic/data";
import { toSummary } from "@/lib/clinic/patient-search";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("patients") };
}

export default function PatientsPage() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="patients.view" screen="patients">
        <Patients />
      </StaffOnly>
    </Suspense>
  );
}

async function Patients() {
  const [viewer, patients, t] = await Promise.all([getStaff(), getPatients(), getTranslations("console.screens")]);
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <ScreenHeader title={t("patients")} />
      <PatientList patients={patients.map(toSummary)} canImport={can(viewer.role, "settings.manage")} />
    </div>
  );
}
