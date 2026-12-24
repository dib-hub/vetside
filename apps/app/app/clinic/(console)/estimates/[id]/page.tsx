import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { EstimateScreen } from "@/components/clinic/estimates/estimate-screen";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getEstimates, getFollowUps, getServices, getStaffMembers } from "@/lib/clinic/data";
import ConsoleNotFound from "../../not-found";

type Props = PageProps<"/clinic/estimates/[id]">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("estimate") };
}

export default function EstimatePage({ params }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="estimates.view" screen="estimate">
        <Detail params={params} />
      </StaffOnly>
    </Suspense>
  );
}

async function Detail({ params }: Pick<Props, "params">) {
  const [{ id }, viewer, { now, timezone, settings }, estimates, followUps, services, staff] = await Promise.all([
    params,
    getStaff(),
    getClinic(),
    getEstimates(),
    getFollowUps(),
    getServices(),
    getStaffMembers(),
  ]);
  return (
    <EstimateScreen
      id={id}
      estimates={estimates.filter((estimate) => estimate.id === id)}
      followUps={can(viewer, "follow-ups.view") ? followUps.filter(({ estimateId }) => estimateId === id) : undefined}
      services={services}
      staff={staff.map((member) => ({ id: member.id, name: member.fullName }))}
      clinic={{ now, timezone, settings }}
      canWrite={can(viewer, "estimates.write")}
      canSend={can(viewer, "estimates.send")}
    >
      <ConsoleNotFound />
    </EstimateScreen>
  );
}
