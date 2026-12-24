import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { GrowthOnly } from "@/components/clinic/growth-only";
import { ReferralDetails } from "@/components/clinic/referrals/referral-details";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getReferrals, getStaffMembers } from "@/lib/clinic/data";
import ConsoleNotFound from "../../not-found";

type Props = PageProps<"/clinic/referrals/[id]">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("referral") };
}

export default function ReferralPage({ params }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="referrals.view" screen="referrals">
        <GrowthOnly screen="referrals">
          <Referral params={params} />
        </GrowthOnly>
      </StaffOnly>
    </Suspense>
  );
}

async function Referral({ params }: Pick<Props, "params">) {
  const [{ id }, viewer, { now, timezone, settings }, referrals, staff] = await Promise.all([
    params,
    getStaff(),
    getClinic(),
    getReferrals(),
    getStaffMembers(),
  ]);
  return (
    <ReferralDetails
      id={id}
      saved={referrals.filter((referral) => referral.id === id)}
      staff={staff.map((member) => ({ id: member.id, name: member.fullName }))}
      viewerId={viewer.id}
      clinic={{ now, timezone }}
      overdueDays={settings.referralOverdueDays}
      canManage={can(viewer, "referrals.manage")}
    >
      <ConsoleNotFound />
    </ReferralDetails>
  );
}
