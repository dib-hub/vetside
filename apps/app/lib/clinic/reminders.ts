import type { Patient, Protocol, RecordItem, Reminder, Visit } from "./data";
import { addDays, addMonths, dateInZone, daysBetween, momentInZone, monthsBetween } from "./dates";
import { splitRecord } from "./patient-record";

export const TRIGGERS = ["after_vaccine", "after_visit", "every_days", "at_age"] as const;
export const PREVIEW_DAYS = 30;

/** Reminders go out in the owner's morning, well outside the quiet hours. */
const SEND_AT = "09:00";

/** What the rules need to know about a patient. */
export type ReminderPet = {
  id: string;
  name: string;
  species: Patient["species"];
  bornOn: string | null;
  ownerName: string;
  timeZone: string;
  vaccines: { name: string; date: string }[];
  visits: { serviceId: string; date: string }[];
};

/** Who a protocol is for and when it sends. */
export type Audience = Pick<Protocol, "species" | "minAgeMonths" | "maxAgeMonths" | "trigger" | "countsFrom">;

export type Send = {
  patientId: string;
  petName: string;
  ownerName: string;
  /** The owner's zone, which the moment was chosen in. */
  timeZone: string;
  dueAt: string;
};

/** Pets that may get reminders: alive, with what is confirmed in their record and the visits that took place. */
export function reminderPets(patients: Patient[], records: RecordItem[], visits: Visit[], timeZone: string): ReminderPet[] {
  const recordsOf = Map.groupBy(records, ({ patientId }) => patientId);
  const visitsOf = Map.groupBy(visits, ({ patientId }) => patientId);
  return patients
    .filter(({ deceasedOn }) => deceasedOn === null)
    .map(({ id, name, species, bornOn, owner }) => ({
      id,
      name,
      species,
      bornOn,
      ownerName: owner.fullName,
      timeZone: owner.timezone,
      vaccines: splitRecord(recordsOf.get(id) ?? [], "")
        .timeline.filter(({ kind }) => kind === "vaccine")
        .map(({ name, date }) => ({ name, date })),
      visits: (visitsOf.get(id) ?? [])
        .filter(({ status }) => status === "completed")
        .map(({ serviceId, startsAt }) => ({ serviceId, date: dateInZone(startsAt, timeZone) })),
    }));
}

const latest = (items: { date: string }[]) => items.map(({ date }) => date).sort().at(-1);

function dueDates(trigger: Audience["trigger"], pet: ReminderPet, startsOn: string, from: string, until: string): string[] {
  switch (trigger.kind) {
    case "after_vaccine":
    case "after_visit": {
      // Only the latest one counts: a newer dose or visit starts the wait again.
      const last = latest(
        trigger.kind === "after_vaccine"
          ? pet.vaccines.filter(({ name }) => name === trigger.vaccine)
          : pet.visits.filter(({ serviceId }) => serviceId === trigger.serviceId),
      );
      return last ? [addDays(last, trigger.days)] : [];
    }
    case "at_age":
      return pet.bornOn ? [addMonths(pet.bornOn, trigger.months)] : [];
    case "every_days": {
      const dates = [];
      // Skips the rounds that are over: a protocol that has run for years has hundreds.
      const rounds = Math.max(1, Math.floor(daysBetween(startsOn, from) / trigger.days));
      for (let date = addDays(startsOn, rounds * trigger.days); date <= until; date = addDays(date, trigger.days)) dates.push(date);
      return dates;
    }
  }
}

/** A pet without a birthday fits only a protocol for every age. */
function isRightAge({ minAgeMonths, maxAgeMonths }: Audience, bornOn: string | null, date: string) {
  if (minAgeMonths === null && maxAgeMonths === null) return true;
  if (bornOn === null) return false;
  const age = monthsBetween(bornOn, date);
  return age >= (minAgeMonths ?? 0) && age <= (maxAgeMonths ?? Infinity);
}

/** What a changed protocol still counts from: "every N days" starts again only when the number of days changes. */
export const keptCount = (protocol: Pick<Protocol, "trigger" | "countsFrom"> | undefined, trigger: Audience["trigger"]) =>
  protocol?.trigger.kind === "every_days" && trigger.kind === "every_days" && trigger.days === protocol.trigger.days
    ? protocol.countsFrom
    : null;

/** Who gets a protocol's reminder after one moment and up to another, the first one first. */
export function sendsBetween(audience: Audience, pets: ReminderPet[], after: string, until: string): Send[] {
  return pets
    .filter(({ species }) => audience.species.includes(species))
    .flatMap((pet) => {
      const { id, name, ownerName, timeZone, bornOn } = pet;
      const startsOn = dateInZone(audience.countsFrom ?? after, timeZone);
      return dueDates(audience.trigger, pet, startsOn, dateInZone(after, timeZone), dateInZone(until, timeZone))
        .filter((date) => isRightAge(audience, bornOn, date))
        .map((date) => ({ patientId: id, petName: name, ownerName, timeZone, dueAt: momentInZone(date, SEND_AT, timeZone) }));
    })
    .filter(({ dueAt }) => dueAt > after && dueAt <= until)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.petName.localeCompare(b.petName));
}

export const previewEnd = (now: string) => new Date(Date.parse(now) + PREVIEW_DAYS * 86_400_000).toISOString();

const isSame = (a: Pick<Reminder, "protocolId" | "patientId" | "dueAt">, b: typeof a) =>
  a.protocolId === b.protocolId && a.patientId === b.patientId && a.dueAt === b.dueAt;

export type QueuedSend = Send & { protocolId: string };

/** What the active protocols send in the next 30 days, without what someone skipped. */
export function reminderQueue(
  protocols: (Audience & Pick<Protocol, "id" | "status">)[],
  pets: ReminderPet[],
  reminders: Reminder[],
  now: string,
): QueuedSend[] {
  return protocols
    .filter(({ status }) => status === "active")
    .flatMap((protocol) =>
      sendsBetween(protocol, pets, now, previewEnd(now)).map((send) => ({ ...send, protocolId: protocol.id })),
    )
    .filter((send) => !reminders.some((reminder) => reminder.status !== "queued" && isSame(reminder, send)))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.petName.localeCompare(b.petName));
}
