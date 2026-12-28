import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { IntakeReview } from "@/components/clinic/intake/intake-review";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { TabVisit } from "@/components/clinic/tab-visit";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getPatient, getPatientRecord, getStaffMembers, getVisit, getVisitFile } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { agreedToAi, splitRecord } from "@/lib/clinic/patient-record";
import ConsoleNotFound from "../../not-found";

type Props = PageProps<"/clinic/intake/[id]">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("intake") };
}

export default function IntakeDetailPage({ params }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="intake.view" screen="intake">
        <Detail params={params} />
      </StaffOnly>
    </Suspense>
  );
}

async function Detail({ params }: Pick<Props, "params">) {
  const { id } = await params;
  const [viewer, { now, timezone }, visit, { intake }, staff] = await Promise.all([
    getStaff(),
    getClinic(),
    getVisit(id),
    getVisitFile(id),
    getStaffMembers(),
  ]);
  const patient = await getPatient(visit?.patientId);
  if (!visit || !patient) {
    return (
      <TabVisit>
        <ConsoleNotFound />
      </TabVisit>
    );
  }
  const { timeline, medicines, allergies } = splitRecord(await getPatientRecord(patient.id), dateInZone(now, timezone));
  return (
    <IntakeReview
      visit={visit}
      intake={intake}
      timeline={timeline}
      medicines={medicines}
      allergies={allergies}
      hasAiConsent={agreedToAi(patient)}
      canApprove={can(viewer, "intake.approve")}
      viewerId={viewer.id}
      staff={staff.map((member) => ({ id: member.id, name: member.fullName }))}
      clinic={{ now, timezone }}
    />
  );
}
