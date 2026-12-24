import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { KeyFacts, MedicalRecord } from "@/components/clinic/medical-record";
import { PatientActivity, PatientVcpr } from "@/components/clinic/patient-activity";
import { PatientProfile } from "@/components/clinic/patient-profile";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import {
  getClinic,
  getEstimates,
  getFollowUps,
  getPatientRecord,
  getPatients,
  getReferrals,
  getRules,
  getServices,
  getVcprEvents,
  getVets,
  getVisits,
  type Patient as PatientData,
} from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { splitRecord } from "@/lib/clinic/patient-record";
import { getReminderData } from "@/lib/clinic/reminder-data";
import { vcprValidity } from "@/lib/clinic/vcpr";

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
  const record = can(viewer, "patients.clinical") && splitRecord(await getPatientRecord(patient.id), today);

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <ScreenHeader
            title={patient.name}
            about={t("patients.petDetails", { species: t(`species.${patient.species}`), breed: patient.breed })}
            back={{ href: "/clinic/patients", label: t("console.screens.patients") }}
          />
          {patient.deceasedOn && <StatusBadge tone="neutral">{t("patients.deceased")}</StatusBadge>}
        </div>
        {!patient.deceasedOn && (
          <div className="flex flex-wrap gap-3">
            {can(viewer, "estimates.write") && (
              <Button asChild variant="outline">
                <Link href={`/clinic/estimates/new?patient=${patient.id}`}>{t("visit.nextSteps.estimate")}</Link>
              </Button>
            )}
            {can(viewer, "referrals.manage") && (
              <Button asChild variant="outline">
                <Link href={`/clinic/referrals/new?patient=${patient.id}`}>{t("visit.nextSteps.referral")}</Link>
              </Button>
            )}
          </div>
        )}
      </div>
      {record && <KeyFacts record={record} />}
      <div className="grid items-start gap-x-12 gap-y-8 xl:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-8">
          {can(viewer, "vcpr.view") && <Vcpr patient={patient} today={today} />}
          <PatientProfile patient={patient} today={today} />
        </div>
        {record ? (
          <MedicalRecord record={record} />
        ) : (
          <p className="max-w-prose text-muted-foreground">{t("patients.clinical.hidden")}</p>
        )}
      </div>
      <Activity patient={patient} />
    </div>
  );
}

async function Vcpr({ patient: { id, name, region }, today }: { patient: PatientData; today: string }) {
  const [exams, rules] = await Promise.all([getVcprEvents(), getRules()]);
  return (
    <PatientVcpr
      patientId={id}
      exams={exams.filter(({ patientId }) => patientId === id)}
      validity={vcprValidity(rules, region, today)}
      region={region}
      today={today}
      petName={name}
    />
  );
}

async function Activity({ patient: { id, name } }: { patient: PatientData }) {
  const viewer = await getStaff();
  const [{ now, timezone }, visits, services, vets, estimates, followUps, referrals, reminders] = await Promise.all([
    getClinic(),
    getVisits(),
    getServices(),
    getVets(),
    can(viewer, "estimates.view") ? getEstimates() : [],
    can(viewer, "follow-ups.view") ? getFollowUps() : undefined,
    can(viewer, "referrals.view") ? getReferrals() : undefined,
    can(viewer, "reminders.view") ? getReminderData() : undefined,
  ]);
  const ofPatient = <Item extends { patientId: string | null }>(items: Item[]) =>
    items.filter(({ patientId }) => patientId === id);
  return (
    <PatientActivity
      patient={{ id, name }}
      visits={ofPatient(visits)}
      services={services.map((service) => ({ id: service.id, name: service.name }))}
      vets={vets}
      estimates={ofPatient(estimates)}
      followUps={followUps && ofPatient(followUps)}
      referrals={referrals && ofPatient(referrals)}
      reminders={
        reminders && {
          protocols: reminders.protocols,
          reminders: ofPatient(reminders.reminders),
          pets: reminders.pets.filter((pet) => pet.id === id),
        }
      }
      clinic={{ now, timezone }}
    />
  );
}
