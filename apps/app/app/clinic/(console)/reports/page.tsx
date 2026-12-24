import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { GrowthOnly } from "@/components/clinic/growth-only";
import { ReportsScreen } from "@/components/clinic/reports/reports-screen";
import { StaffOnly } from "@/components/clinic/staff-only";
import { Skeleton } from "@/components/ui/skeleton";
import { getClinic, getReportData } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { readRange } from "@/lib/clinic/reports";

type Props = PageProps<"/clinic/reports">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("reports") };
}

export default function ReportsPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<ReportsSkeleton />}>
      <StaffOnly capability="reports.view" screen="reports">
        <GrowthOnly screen="reports">
          <Reports searchParams={searchParams} />
        </GrowthOnly>
      </StaffOnly>
    </Suspense>
  );
}

async function Reports({ searchParams }: Pick<Props, "searchParams">) {
  const [params, clinic, data] = await Promise.all([searchParams, getClinic(), getReportData()]);
  const today = dateInZone(clinic.now, clinic.timezone);
  return (
    <ReportsScreen
      data={data}
      range={readRange(params, data.firstDay, today)}
      today={today}
      currency={clinic.settings.currency}
    />
  );
}

async function ReportsSkeleton() {
  const t = await getTranslations("common");
  return (
    <div className="flex flex-col gap-8">
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <Skeleton className="h-15 w-full max-w-sm" />
      <Skeleton className="h-28 md:h-19" />
      <Skeleton className="h-72 md:h-32" />
      <Skeleton className="h-80" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}
