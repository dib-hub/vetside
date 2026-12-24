import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { BookingLimitsForm } from "@/components/clinic/calendar/booking-limits-form";
import { WeeklyHours } from "@/components/clinic/calendar/weekly-hours";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getAvailability, getClinic, getVets } from "@/lib/clinic/data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("weekly-hours") };
}

export default function AvailabilityPage() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="calendar.manage" screen="weekly-hours">
        <Availability />
      </StaffOnly>
    </Suspense>
  );
}

async function Availability() {
  const [viewer, availability, vets, { locations, settings }, t] = await Promise.all([
    getStaff(),
    getAvailability(),
    getVets(),
    getClinic(),
    getTranslations(),
  ]);
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <ScreenHeader
        title={t("console.screens.weekly-hours")}
        about={t("availability.about")}
        back={{ href: "/clinic/calendar", label: t("console.screens.calendar") }}
      />
      <WeeklyHours availability={availability} vets={vets} locations={locations.map(({ id, name }) => ({ id, name }))} />
      {can(viewer.role, "settings.manage") && <BookingLimitsForm settings={settings} />}
    </div>
  );
}
