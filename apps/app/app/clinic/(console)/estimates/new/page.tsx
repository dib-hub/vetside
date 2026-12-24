import { HeartIcon, PawPrintIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { EstimateList } from "@/components/clinic/estimates/estimate-list";
import { NewEstimate } from "@/components/clinic/estimates/new-estimate";
import { ReadOnlyNote } from "@/components/clinic/read-only";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getEstimates, getPatients, getServices, getVisits } from "@/lib/clinic/data";

type Props = PageProps<"/clinic/estimates/new">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("new-estimate") };
}

export default function NewEstimatePage({ searchParams }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="estimates.write" screen="new-estimate">
        <Builder searchParams={searchParams} />
      </StaffOnly>
    </Suspense>
  );
}

async function Builder({ searchParams }: Pick<Props, "searchParams">) {
  const [query, viewer, { now, timezone, settings }, visits, patients, estimates, services, t] = await Promise.all([
    searchParams,
    getStaff(),
    getClinic(),
    getVisits(),
    getPatients(),
    getEstimates(),
    getServices(),
    getTranslations("estimates"),
  ]);
  const visit = visits.find(({ id }) => id === query.visit);
  const patient = patients.find(({ id }) => id === (visit ? visit.patientId : query.patient));
  if (!patient) {
    return (
      <StateMessage icon={PawPrintIcon} title={t("noPatient.title")} body={t("noPatient.body")}>
        <Button asChild>
          <Link href="/clinic/patients">{t("noPatient.action")}</Link>
        </Button>
      </StateMessage>
    );
  }
  const pet = patient.name;
  if (patient.deceasedOn) {
    return (
      <StateMessage icon={HeartIcon} title={t("deceased.title", { pet })} body={t("deceased.body")}>
        <Button asChild>
          <Link href={`/clinic/patients/${patient.id}`}>{t("deceased.action")}</Link>
        </Button>
      </StateMessage>
    );
  }

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <ScreenHeader
        title={t("newTitle", { pet })}
        about={visit ? t("about", { owner: patient.owner.fullName, reason: visit.reason }) : patient.owner.fullName}
        back={
          visit
            ? { href: `/clinic/visits/${visit.id}`, label: t("backToVisit", { pet }) }
            : { href: `/clinic/patients/${patient.id}`, label: t("backToPatient", { pet }) }
        }
      />
      {can(viewer, "estimates.write") ? (
        <NewEstimate
          // Another pet or visit is another estimate.
          key={visit?.id ?? patient.id}
          about={{
            patientId: patient.id,
            petName: pet,
            ownerName: patient.owner.fullName,
            visitId: visit?.id ?? null,
            createdById: viewer.id,
          }}
          services={services}
          clinic={{ now, settings }}
          canSend={can(viewer, "estimates.send")}
        />
      ) : (
        <ReadOnlyNote />
      )}
      <EstimateList
        patientId={patient.id}
        petName={pet}
        estimates={estimates.filter(({ patientId }) => patientId === patient.id)}
        clinic={{ now, timezone }}
      />
    </div>
  );
}
