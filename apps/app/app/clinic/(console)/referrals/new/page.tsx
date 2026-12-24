import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { GrowthOnly } from "@/components/clinic/growth-only";
import { ReferralForm } from "@/components/clinic/referrals/referral-form";
import { ReferralPatientPicker } from "@/components/clinic/referrals/referral-patient-picker";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getPatientRecord, getPatients, getReferralClinics, getVisits } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { splitRecord } from "@/lib/clinic/patient-record";

type Props = PageProps<"/clinic/referrals/new">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("new-referral") };
}

export default function NewReferralPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="referrals.manage" screen="new-referral">
        <GrowthOnly screen="referrals">
          <NewReferral searchParams={searchParams} />
        </GrowthOnly>
      </StaffOnly>
    </Suspense>
  );
}

async function NewReferral({ searchParams }: Pick<Props, "searchParams">) {
  const [{ visit: visitId, patient: patientId }, viewer, { now, timezone }, visits, patients, clinics, t] =
    await Promise.all([
      searchParams,
      getStaff(),
      getClinic(),
      getVisits(),
      getPatients(),
      getReferralClinics(),
      getTranslations(),
    ]);
  // The role fits, but nothing can be sent while the console is read only.
  if (!can(viewer, "referrals.manage")) redirect("/clinic/referrals");
  const visit = visits.find(({ id }) => id === visitId);
  const patient = patients.find(({ id, deceasedOn }) => id === (visit?.patientId ?? patientId) && !deceasedOn);
  const record = patient && splitRecord(await getPatientRecord(patient.id), dateInZone(now, timezone));

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <ScreenHeader
        title={t("console.screens.new-referral")}
        about={
          patient &&
          t("referrals.form.forPet", {
            pet: patient.name,
            species: t(`species.${patient.species}`),
            breed: patient.breed,
          })
        }
        back={{ href: "/clinic/referrals", label: t("console.screens.referrals") }}
      />
      {patient && record ? (
        <ReferralForm
          // A form that was started for another pet must not go on with this one.
          key={patient.id}
          patient={{
            id: patient.id,
            pet: { name: patient.name, species: patient.species, breed: patient.breed },
            ownerName: patient.owner.fullName,
          }}
          visitId={visit?.id ?? null}
          clinics={clinics}
          records={record.timeline.map(({ id, kind, name, date }) => ({ id, kind, name, date }))}
          tickedIds={[...record.allergies, ...record.medicines].map(({ id }) => id)}
          unconfirmedCount={record.unconfirmed.length}
          viewerId={viewer.id}
          now={now}
        />
      ) : (
        <ReferralPatientPicker />
      )}
    </div>
  );
}
