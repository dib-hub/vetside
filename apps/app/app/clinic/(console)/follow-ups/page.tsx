import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { FollowUpBoard } from "@/components/clinic/follow-ups/follow-up-board";
import { GrowthOnly } from "@/components/clinic/growth-only";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import {
  getClinic,
  getEstimates,
  getFollowUps,
  getPatients,
  getStaffMembers,
  getTemplates,
  getVisits,
} from "@/lib/clinic/data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("follow-ups") };
}

export default function FollowUpsPage() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="follow-ups.view" screen="follow-ups">
        <GrowthOnly screen="follow-ups">
          <FollowUps />
        </GrowthOnly>
      </StaffOnly>
    </Suspense>
  );
}

async function FollowUps() {
  const [viewer, { name, now, timezone, settings }, followUps, estimates, visits, patients, staff, templates, t] =
    await Promise.all([
      getStaff(),
      getClinic(),
      getFollowUps(),
      getEstimates(),
      getVisits(),
      getPatients(),
      getStaffMembers(),
      getTemplates(),
      getTranslations(),
    ]);
  const isFollowedUp = (patientId: string) => followUps.some((followUp) => followUp.patientId === patientId);

  return (
    <div className="flex max-w-7xl flex-col gap-8">
      <ScreenHeader title={t("console.screens.follow-ups")} about={t("followUps.about")} />
      <FollowUpBoard
        followUps={followUps}
        estimates={estimates.filter(({ id }) => followUps.some(({ estimateId }) => estimateId === id))}
        visits={visits.filter(({ patientId }) => isFollowedUp(patientId))}
        phones={Object.fromEntries(
          patients.filter(({ id }) => isFollowedUp(id)).map(({ id, owner }) => [id, owner.phone]),
        )}
        staff={staff.map((member) => ({ id: member.id, name: member.fullName }))}
        templates={templates.filter(({ kind }) => kind === "follow_up")}
        clinic={{ name, now, timezone, settings }}
        viewerId={viewer.id}
        canManage={can(viewer, "follow-ups.manage")}
        canBook={can(viewer, "calendar.manage")}
        deceasedIds={patients.filter(({ id, deceasedOn }) => deceasedOn && isFollowedUp(id)).map(({ id }) => id)}
      />
    </div>
  );
}
