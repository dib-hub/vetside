import "server-only";
import { redirect } from "next/navigation";
import type { RecordItemKind, Species } from "@repo/core";
import { dayKey, petStatus, weightInKg } from "@repo/core/owner/logic";
import { openOwnerStore, redFlags, type OwnerStore } from "./sample";
import type * as T from "./types";

// Everything the owner pages read. To connect the database, replace each body with a query of the same shape.

const byId = <Row extends { id: string }>(rows: Row[], id: string | null) => rows.find((r) => r.id === id) ?? null;
const petName = (s: OwnerStore, id: string) => byId(s.pets, id)?.name ?? "";

export async function getViewer(): Promise<T.Viewer> {
  const s = await openOwnerStore();
  return { ...s.viewer, unread: s.notifications.filter((n) => !n.read_at).length, now: Date.now() };
}

/** Sitters only see care cards. The database policies must enforce this too. */
export async function getOwner(): Promise<T.Viewer> {
  const viewer = await getViewer();
  if (viewer.role === "sitter") redirect("/app");
  return viewer;
}

export type PetSummary = T.Pet & { status: ReturnType<typeof petStatus> };

export async function getPets(): Promise<PetSummary[]> {
  const s = await openOwnerStore();
  return s.pets.map((p) => ({ ...p, status: petStatus(s.reminders.filter((r) => r.pet_id === p.id), Date.now(), s.viewer.profile.timezone) }));
}

export type PetDetail = {
  pet: PetSummary;
  clinic: T.Clinic | null;
  records: T.RecordFile[];
  timeline: T.TimelineEvent[];
  allergies: T.RecordItem[];
  medicines: T.RecordItem[];
  weights: { date: string; kg: number }[];
  plans: { visit_id: string; starts_at: string; items: T.PlanItem[] }[];
};

export async function getPet(id: string): Promise<PetDetail | null> {
  const s = await openOwnerStore();
  const pet = byId(await getPets(), id);
  if (!pet) return null;
  const items = s.items.filter((i) => i.pet_id === id);
  const confirmed = (kind: RecordItemKind) => items.filter((i) => i.kind === kind && i.confirmed);
  const visits = s.visits.filter((v) => v.pet_id === id);
  return {
    pet,
    clinic: byId(s.clinics, pet.clinic_id),
    records: s.records.filter((r) => r.pet_id === id).toSorted((a, b) => b.created_at.localeCompare(a.created_at)),
    timeline: timeline(items, s.records, visits, s.viewer.profile.timezone),
    allergies: confirmed("allergy"),
    medicines: confirmed("medicine"),
    weights: confirmed("weight").flatMap((i) => {
      const kg = weightInKg(i.data);
      return kg === null ? [] : [{ date: i.date, kg }];
    }).sort((a, b) => a.date.localeCompare(b.date)),
    // Active: something is still to do, or the next check is still ahead.
    plans: visits.filter((v) => v.summary && v.plan.length && (v.plan.some((i) => !i.done) || (v.summary.next_check ?? "") >= dayKey(new Date().toISOString(), s.viewer.profile.timezone))).map((v) => ({ visit_id: v.id, starts_at: v.starts_at, items: v.plan })),
  };
}

/** Opens the uploaded file at the page an item was read from. */
const sourceLink = (record: T.RecordFile | null, page: number | null) => record && `${record.url}#page=${page ?? 1}`;

function timeline(items: T.RecordItem[], records: T.RecordFile[], visits: T.Visit[], tz: string): T.TimelineEvent[] {
  return [
    ...items.map((i) => ({
      id: i.id, type: i.kind, title: i.data.name, date: i.date, source: i.source, confirmed: i.confirmed,
      detail: [i.data.dose, i.data.frequency, [i.data.value, i.data.unit].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null,
      href: i.confirmed ? sourceLink(byId(records, i.record_id), i.source_page) : `/app/pets/${i.pet_id}/records/new`,
    })),
    ...visits.filter((v) => v.status === "completed").map((v) => ({
      id: v.id, type: "visit" as const, title: v.service_name, date: dayKey(v.starts_at, tz), source: "clinic" as const,
      confirmed: true, detail: v.summary?.headline ?? null, href: `/app/visits/${v.id}`,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

export async function getRecentEvents(): Promise<(T.TimelineEvent & { pet_name: string })[]> {
  const s = await openOwnerStore();
  return s.pets
    .filter((p) => !p.deceased_at)
    .flatMap((p) => timeline(s.items.filter((i) => i.pet_id === p.id && i.confirmed), s.records, s.visits.filter((v) => v.pet_id === p.id), s.viewer.profile.timezone).map((e) => ({ ...e, pet_name: p.name })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
}

export type ReviewEntry = { record: T.RecordFile; items: T.RecordItem[] };

export async function getReview(petId: string): Promise<ReviewEntry[]> {
  const s = await openOwnerStore();
  return s.records
    .filter((r) => r.pet_id === petId && r.status !== "done")
    .map((record) => ({ record, items: s.items.filter((i) => i.record_id === record.id && !i.confirmed) }));
}

export type PetLook = Pick<T.Pet, "name" | "species" | "photo_path">;
const look = ({ name, species, photo_path }: T.Pet): PetLook => ({ name, species, photo_path });

export type ReminderRow = T.Reminder & { pet_name: string; pet: PetLook };

export async function getReminders(): Promise<ReminderRow[]> {
  const s = await openOwnerStore();
  return s.reminders
    .flatMap((r) => {
      const pet = byId(s.pets, r.pet_id);
      return pet && !pet.deceased_at ? [{ ...r, pet_name: pet.name, pet: look(pet) }] : [];
    })
    .sort((a, b) => a.due_at.localeCompare(b.due_at));
}

export type VisitRow = T.Visit & { pet_name: string; pet: PetLook; clinic: T.Clinic };

export async function getVisits(): Promise<VisitRow[]> {
  const s = await openOwnerStore();
  return s.visits
    .flatMap((v) => {
      const clinic = byId(s.clinics, v.clinic_id);
      const pet = byId(s.pets, v.pet_id);
      return clinic && pet ? [{ ...v, clinic, pet_name: pet.name, pet: look(pet) }] : [];
    })
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

export const getVisit = async (id: string) => byId(await getVisits(), id);

export async function getLinkedClinics(): Promise<T.Clinic[]> {
  const s = await openOwnerStore();
  return s.clinics.filter((c) => s.linked.includes(c.id));
}

export async function getEstimate(id: string) {
  const s = await openOwnerStore();
  const estimate = byId(s.estimates, id);
  const clinic = byId(s.clinics, estimate?.clinic_id ?? null);
  return estimate && clinic ? { estimate, clinic, pet_name: petName(s, estimate.pet_id) } : null;
}

export async function getThreads(): Promise<(T.Thread & { pet_name: string; clinic: T.Clinic; visit_at: string | null })[]> {
  const s = await openOwnerStore();
  const last = (t: T.Thread) => t.messages.at(-1)?.created_at ?? "";
  return s.threads
    .flatMap((t) => {
      const clinic = byId(s.clinics, t.clinic_id);
      return clinic ? [{ ...t, clinic, pet_name: petName(s, t.pet_id), visit_at: byId(s.visits, t.visit_id)?.starts_at ?? null }] : [];
    })
    .sort((a, b) => last(b).localeCompare(last(a)));
}

export async function getNotifications(): Promise<T.Notification[]> {
  const s = await openOwnerStore();
  return s.notifications.toSorted((a, b) => Number(Boolean(a.read_at)) - Number(Boolean(b.read_at)) || b.created_at.localeCompare(a.created_at));
}

export async function getPayments() {
  const s = await openOwnerStore();
  const clinicName = (id: string) => byId(s.clinics, id)?.name ?? "";
  return {
    payments: s.payments
      .map((p) => ({ ...p, pet_name: petName(s, p.pet_id), clinic_name: clinicName(p.clinic_id) }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    cards: s.cards.map((c) => ({ ...c, clinic_name: clinicName(c.clinic_id) })),
  };
}

export async function getShareLinks() {
  const s = await openOwnerStore();
  return s.links.map((l) => ({ ...l, pet_name: petName(s, l.pet_id) }));
}

export const getMembers = async () => (await openOwnerStore()).members;
export const getSettings = async () => (await openOwnerStore()).settings;

/** A finished symptom check, reused as the reason for booking. */
export const getCheckIn = async (id: string) => byId((await openOwnerStore()).checks, id);

export async function getRedFlags(): Promise<Partial<Record<Species, T.RedFlag[]>>> {
  const s = await openOwnerStore();
  return Object.fromEntries(s.pets.map((p) => [p.species, redFlags(p.species)]));
}
