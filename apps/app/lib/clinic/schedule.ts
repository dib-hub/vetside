import type { AvailabilityRule, Clinic, Service, TimeOff, Visit } from "./data";
import { dateInZone, minutesOf, momentInZone, timeInZone, timeOfMinutes, weekdayOf } from "./dates";

export const SLOT_STEP_MIN = 15;
export const DAY_MIN = 24 * 60;
const NO_SHOW_AFTER_MIN = 10;
const MINUTE_MS = 60_000;

export type Slot = { time: string; startsAt: string; endsAt: string; locationId: string };

/** Whether the visit still holds its place in the calendar. */
export function takesTime({ status }: Pick<Visit, "status">): boolean {
  return status !== "cancelled" && status !== "expired" && status !== "no_show";
}

export function overlaps(a: { startsAt: string; endsAt: string }, b: { startsAt: string; endsAt: string }): boolean {
  return Date.parse(a.startsAt) < Date.parse(b.endsAt) && Date.parse(b.startsAt) < Date.parse(a.endsAt);
}

/** The times a visit can start on a date: the vet's hours, minus other visits with their buffers, minus blocked time. */
export function freeSlots({
  date,
  vetId,
  service,
  movingVisitId,
  availability,
  visits,
  timeOff,
  services,
  clinic,
}: {
  date: string;
  vetId: string;
  service: Pick<Service, "mode" | "durationMin" | "bufferMin">;
  /** A visit being moved does not stand in its own way. */
  movingVisitId?: string;
  availability: AvailabilityRule[];
  visits: Visit[];
  timeOff: TimeOff[];
  services: Pick<Service, "id" | "bufferMin">[];
  clinic: Pick<Clinic, "now" | "timezone">;
}): Slot[] {
  const later = (at: string, minutes: number) => new Date(Date.parse(at) + minutes * MINUTE_MS).toISOString();
  const taken = [
    ...timeOff.filter((block) => block.vetId === vetId),
    ...visits
      .filter((visit) => visit.vetId === vetId && visit.id !== movingVisitId && takesTime(visit))
      .map(({ serviceId, startsAt, endsAt }) => ({
        startsAt,
        endsAt: later(endsAt, services.find(({ id }) => id === serviceId)?.bufferMin ?? 0),
      })),
  ];

  const slots: Slot[] = [];
  for (const rule of availability) {
    const fits = rule.vetId === vetId && rule.weekday === weekdayOf(date) && (rule.mode === "any" || rule.mode === service.mode);
    if (!fits) continue;
    for (let start = minutesOf(rule.from); start + service.durationMin <= minutesOf(rule.to); start += SLOT_STEP_MIN) {
      const time = timeOfMinutes(start);
      const startsAt = momentInZone(date, time, clinic.timezone);
      const withBuffer = { startsAt, endsAt: later(startsAt, service.durationMin + service.bufferMin) };
      if (Date.parse(startsAt) >= Date.parse(clinic.now) && !taken.some((other) => overlaps(withBuffer, other))) {
        slots.push({ time, startsAt, endsAt: later(startsAt, service.durationMin), locationId: rule.locationId });
      }
    }
  }
  return slots.sort((a, b) => a.time.localeCompare(b.time));
}

/** Until it starts, a visit can be cancelled, also when the owner is already here. */
export const canCancel = ({ status }: Pick<Visit, "status">): boolean => status === "booked" || status === "checked_in";

/** The owner has 10 minutes to turn up before a vet may mark a no-show. */
export function canMarkNoShow({ status, startsAt }: Pick<Visit, "status" | "startsAt">, now: string): boolean {
  return status === "booked" && Date.parse(now) >= Date.parse(startsAt) + NO_SHOW_AFTER_MIN * MINUTE_MS;
}

/** What the owner gets back for a cancelled visit or a no-show, by the clinic's cancellation rule. */
export function refundCents(
  { priceCents, depositCents, startsAt }: Pick<Visit, "priceCents" | "depositCents" | "startsAt">,
  { cancellationCutoffHours, lateCancelRefund }: Pick<Clinic["settings"], "cancellationCutoffHours" | "lateCancelRefund">,
  now: string,
): number {
  const isInTime = Date.parse(startsAt) - Date.parse(now) >= cancellationCutoffHours * 60 * MINUTE_MS;
  if (isInTime) return priceCents;
  return { full: priceCents, keep_deposit: priceCents - depositCents, none: 0 }[lateCancelRefund];
}

/** The part of a date that a visit or blocked time fills, in minutes after midnight. Null when it is on other days. */
export function minutesOnDate({ startsAt, endsAt }: { startsAt: string; endsAt: string }, date: string, timeZone: string) {
  const firstDay = dateInZone(startsAt, timeZone);
  const lastDay = dateInZone(endsAt, timeZone);
  if (date < firstDay || date > lastDay) return null;
  const from = date === firstDay ? minutesOf(timeInZone(startsAt, timeZone)) : 0;
  const to = date === lastDay ? minutesOf(timeInZone(endsAt, timeZone)) : DAY_MIN;
  return to > from ? { from, to } : null;
}
