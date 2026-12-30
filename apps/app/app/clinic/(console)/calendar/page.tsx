import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Calendar } from "@/components/clinic/calendar/calendar";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getAvailability, getClinic, getServices, getTimeOff, getVets, getVisits } from "@/lib/clinic/data";
import { addDays, dateInZone, momentInZone } from "@/lib/clinic/dates";
import { daySchema } from "@/lib/clinic/setup-schemas";

type Props = PageProps<"/clinic/calendar">;

/** How far back the calendar goes before it loads more. */
const DAYS_BEFORE = 28;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("calendar") };
}

export default function CalendarPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="calendar.view" screen="calendar">
        <Schedule searchParams={searchParams} />
      </StaffOnly>
    </Suspense>
  );
}

async function Schedule({ searchParams }: Pick<Props, "searchParams">) {
  const [query, { now, timezone, locations, settings }] = await Promise.all([searchParams, getClinic()]);
  const today = dateInZone(now, timezone);
  const date = daySchema.safeParse([query.date].flat().at(0)).data ?? today;
  // Every visit to come is loaded, because the booking form looks for free times.
  const loadedFrom = addDays(date < today ? date : today, -DAYS_BEFORE);
  const [viewer, visits, availability, timeOff, services, vets] = await Promise.all([
    getStaff(),
    getVisits({ endsAfter: momentInZone(loadedFrom, "00:00", timezone) }),
    getAvailability(),
    getTimeOff(),
    getServices(),
    getVets(),
  ]);
  return (
    <Calendar
      visits={visits}
      loadedFrom={loadedFrom}
      availability={availability}
      timeOff={timeOff}
      services={services}
      vets={vets}
      clinic={{ now, timezone, locations, settings }}
      ownVetId={vets.find(({ id }) => id === viewer.id)?.id}
      canManage={can(viewer, "calendar.manage")}
      canBlockOwn={can(viewer, "calendar.own_time_off")}
      canNoShow={can(viewer, "visits.no_show")}
      canAddStaff={can(viewer, "settings.manage")}
    />
  );
}
