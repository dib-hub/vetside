import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { GrowthOnly } from "@/components/clinic/growth-only";
import { ReferralList } from "@/components/clinic/referrals/referral-list";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getReferrals } from "@/lib/clinic/data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("referrals") };
}

export default function ReferralsPage() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="referrals.view" screen="referrals">
        <GrowthOnly screen="referrals">
          <Referrals />
        </GrowthOnly>
      </StaffOnly>
    </Suspense>
  );
}

async function Referrals() {
  const [viewer, { now, timezone, settings }, referrals, t] = await Promise.all([
    getStaff(),
    getClinic(),
    getReferrals(),
    getTranslations(),
  ]);
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <ScreenHeader title={t("console.screens.referrals")} about={t("referrals.about")} />
        {can(viewer, "referrals.manage") && (
          <Button asChild>
            <Link href="/clinic/referrals/new">{t("referrals.create")}</Link>
          </Button>
        )}
      </div>
      <ReferralList
        referrals={referrals}
        clinic={{ now, timezone }}
        overdueDays={settings.referralOverdueDays}
        canSetDays={can(viewer, "settings.manage")}
      />
    </div>
  );
}
