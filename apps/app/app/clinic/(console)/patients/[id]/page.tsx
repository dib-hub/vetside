import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { KeyFacts, MedicalRecord } from "@/components/clinic/medical-record";
import { PatientProfile } from "@/components/clinic/patient-profile";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { StatusBadge } from "@/components/shared/status-badge";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getPatientRecord, getPatients } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { splitRecord } from "@/lib/clinic/patient-record";

type Props = PageProps<"/clinic/patients/[id]">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("patient") };
}

export default function PatientPage({ params }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="patients.view" screen="patients">
        <Patient params={params} />
      </StaffOnly>
    </Suspense>
  );
}

async function Patient({ params }: Pick<Props, "params">) {
  const [{ id }, viewer, clinic, patients, t] = await Promise.all([
    params,
    getStaff(),
    getClinic(),
    getPatients(),
    getTranslations(),
  ]);
  const patient = patients.find((pet) => pet.id === id);
  if (!patient) notFound();
  const today = dateInZone(clinic.now, clinic.timezone);
  // Without this capability the record is never read, so nothing clinical is sent.
  const record = can(viewer.role, "patients.clinical") && splitRecord(await getPatientRecord(patient.id), today);

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <div className="flex flex-col gap-2">
        <ScreenHeader
          title={patient.name}
          about={t("patients.petDetails", { species: t(`species.${patient.species}`), breed: patient.breed })}
          back={{ href: "/clinic/patients", label: t("console.screens.patients") }}
        />
        {patient.deceasedOn && <StatusBadge tone="neutral">{t("patients.deceased")}</StatusBadge>}
      </div>
      {record && <KeyFacts record={record} />}
      <div className="grid items-start gap-x-12 gap-y-8 xl:grid-cols-[16rem_minmax(0,1fr)]">
        <PatientProfile patient={patient} today={today} />
        {record ? (
          <MedicalRecord record={record} />
        ) : (
          <p className="max-w-prose text-muted-foreground">{t("patients.clinical.hidden")}</p>
        )}
      </div>
    </div>
  );
}
