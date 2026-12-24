import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Calendar } from "@/components/clinic/calendar/calendar";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getAvailability, getClinic, getServices, getTimeOff, getVets, getVisits } from "@/lib/clinic/data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("calendar") };
}

export default function CalendarPage() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="calendar.view" screen="calendar">
        <Schedule />
      </StaffOnly>
    </Suspense>
  );
}

async function Schedule() {
  const [viewer, visits, availability, timeOff, services, vets, { now, timezone, locations, settings }] = await Promise.all([
    getStaff(),
    getVisits(),
    getAvailability(),
    getTimeOff(),
    getServices(),
    getVets(),
    getClinic(),
  ]);
  return (
    <Calendar
      visits={visits}
      availability={availability}
      timeOff={timeOff}
      services={services}
      vets={vets}
      clinic={{ now, timezone, locations, settings }}
      ownVetId={vets.find(({ id }) => id === viewer.id)?.id}
      canManage={can(viewer.role, "calendar.manage")}
      canBlockOwn={can(viewer.role, "calendar.own_time_off")}
      canNoShow={can(viewer.role, "visits.no_show")}
      canAddStaff={can(viewer.role, "settings.manage")}
    />
  );
}
