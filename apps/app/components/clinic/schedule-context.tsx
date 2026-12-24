"use client";

import { createContext, useContext, useState } from "react";
import type { AvailabilityRule, TimeOff, Visit } from "@/lib/clinic/data";

type Schedule = {
  changedVisits: Visit[];
  saveVisit: (visit: Visit) => void;
  availability: AvailabilityRule[] | null;
  setAvailability: (rules: AvailabilityRule[]) => void;
  timeOff: TimeOff[] | null;
  setTimeOff: (blocks: TimeOff[]) => void;
};

const ScheduleContext = createContext<Schedule | null>(null);

/**
 * What changed in the schedule, so Today, the calendar and the weekly hours show the same.
 * shortcut: the changes live in this tab only, replace them with server actions when the backend exists.
 */
export function ScheduleProvider({ children }: { children: React.ReactNode }) {
  const [changedVisits, setChangedVisits] = useState<Visit[]>([]);
  const [availability, setAvailability] = useState<AvailabilityRule[] | null>(null);
  const [timeOff, setTimeOff] = useState<TimeOff[] | null>(null);

  function saveVisit(visit: Visit) {
    setChangedVisits((previous) => [...previous.filter(({ id }) => id !== visit.id), visit]);
  }

  return (
    <ScheduleContext value={{ changedVisits, saveVisit, availability, setAvailability, timeOff, setTimeOff }}>
      {children}
    </ScheduleContext>
  );
}

function useSchedule() {
  const schedule = useContext(ScheduleContext);
  if (!schedule) throw new Error("This component needs a ScheduleProvider around it");
  return schedule;
}

/** The saved visits with the changes of this tab, in the order they start. */
export function useVisits(saved: Visit[]) {
  const { changedVisits, saveVisit } = useSchedule();
  const visits = [...saved.filter(({ id }) => !changedVisits.some((visit) => visit.id === id)), ...changedVisits].sort(
    (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
  );
  return [visits, saveVisit] as const;
}

/** One visit with the changes of this tab. */
export function useVisit(saved: Visit) {
  const [visits, saveVisit] = useVisits([saved]);
  return [visits.find(({ id }) => id === saved.id) ?? saved, saveVisit] as const;
}

export function useAvailability(saved: AvailabilityRule[]) {
  const { availability, setAvailability } = useSchedule();
  return [availability ?? saved, setAvailability] as const;
}

export function useTimeOff(saved: TimeOff[]) {
  const { timeOff, setTimeOff } = useSchedule();
  return [timeOff ?? saved, setTimeOff] as const;
}
