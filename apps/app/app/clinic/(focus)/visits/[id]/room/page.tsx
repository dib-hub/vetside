import { BuildingIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import ConsoleNotFound from "@/app/clinic/(console)/not-found";
import { VideoRoom } from "@/components/clinic/room/video-room";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { TabVisit } from "@/components/clinic/tab-visit";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import {
  getClinic,
  getIntakes,
  getPatientRecord,
  getPatients,
  getRuleDecisions,
  getStaffMembers,
  getVisitNotes,
  getVisits,
} from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { splitRecord } from "@/lib/clinic/patient-record";

type Props = PageProps<"/clinic/visits/[id]/room">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("video-room") };
}

export default function RoomPage({ params }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="visits.run" screen="video-room">
        <Room params={params} />
      </StaffOnly>
    </Suspense>
  );
}

async function Room({ params }: Pick<Props, "params">) {
  const [{ id }, t, viewer, clinic, visits, patients, staff, intakes, notes, decisions] = await Promise.all([
    params,
    getTranslations(),
    getStaff(),
    getClinic(),
    getVisits(),
    getPatients(),
    getStaffMembers(),
    getIntakes(),
    getVisitNotes(),
    getRuleDecisions(),
  ]);
  const visit = visits.find((item) => item.id === id);
  const patient = patients.find((item) => item.id === visit?.patientId);
  if (!visit || !patient) {
    return (
      <TabVisit>
        <ConsoleNotFound />
      </TabVisit>
    );
  }
  if (visit.mode !== "video") {
    return (
      <StateMessage icon={BuildingIcon} title={t("room.inClinic.title", { pet: visit.pet.name })} body={t("room.inClinic.body")}>
        <Button asChild>
          <Link href={`/clinic/visits/${id}`}>{t("room.back")}</Link>
        </Button>
      </StateMessage>
    );
  }
  const record = splitRecord(await getPatientRecord(patient.id), dateInZone(clinic.now, clinic.timezone));
  const names = (items: { name: string }[]) => items.map(({ name }) => name);
  const ofVisit = <Part extends { visitId: string }>(parts: Part[]) => parts.find(({ visitId }) => visitId === id) ?? null;

  return (
    <VideoRoom
      visit={visit}
      file={{ intake: ofVisit(intakes), note: ofVisit(notes), decision: ofVisit(decisions) }}
      safety={{
        allergies: names(record.allergies),
        unconfirmedAllergies: names(record.unconfirmed.filter(({ kind }) => kind === "allergy")),
        weightKg: patient.weightKg,
      }}
      ownerPhone={patient.owner.phone}
      staff={staff.map((member) => ({ id: member.id, name: member.fullName }))}
      viewerId={viewer.id}
      clinic={{ now: clinic.now, timezone: clinic.timezone, phone: clinic.phone }}
      canRun={can(viewer, "visits.run")}
    />
  );
}
