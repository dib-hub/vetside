import "server-only";
import { redirect } from "next/navigation";
import type { RecordItemKind, Species } from "@repo/core";
import { dayKey, isUpcoming, petStatus, weightHistory, weightIn } from "@repo/core/owner/logic";
import { requireArea } from "@/lib/auth/area";
import { openOwnerStore as openStore, redFlags, type OwnerStore } from "./sample";
import { canRemovePet } from "./service";
import type * as T from "./types";

// Everything the owner pages read. To connect the database, replace each body with a query of the same shape.

/** Every read starts here, so nothing of an owner is shown to anyone else. */
async function openOwnerStore() {
  await requireArea("owner");
  return openStore();
}

const byId = <Row extends { id: string }>(rows: Row[], id: string | null) => rows.find((r) => r.id === id) ?? null;
const petName = (s: OwnerStore, id: string) => byId(s.pets, id)?.name ?? "";

export async function getViewer(): Promise<T.Viewer> {
  const s = await openOwnerStore();
  return { ...s.viewer, unread: s.notifications.filter((n) => !n.read_at).length, now: Date.now(), deletion_requested_at: s.settings.deletion_requested_at };
}

/** Sitters only see care cards. The database policies must enforce this too. A closed account only sees Home, which says so. */
export async function getOwner(): Promise<T.Viewer> {
  const viewer = await getViewer();
  if (viewer.role === "sitter" || viewer.deletion_requested_at) redirect("/app");
  if (viewer.onboarding_step < 6) redirect("/app/onboarding");
  return viewer;
}

export type PetSummary = T.Pet & { status: ReturnType<typeof petStatus> };

/** A sitter gets the living pets, and none once their last day is over. */
export async function getPets(): Promise<PetSummary[]> {
  const s = await openOwnerStore();
  const { role, access_until } = s.viewer;
  const over = access_until !== null && Date.parse(access_until) < Date.now();
  const visible = role !== "sitter" ? s.pets : over ? [] : s.pets.filter((p) => !p.deceased_at);
  return visible.map((p) => ({ ...p, status: petStatus(withBooking(s).filter((r) => r.pet_id === p.id), Date.now(), s.viewer.profile.timezone) }));
}

export type PetDetail = {
  pet: PetSummary;
  clinic: T.Clinic | null;
  records: T.RecordFile[];
  timeline: T.TimelineEvent[];
  allergies: T.RecordItem[];
  medicines: T.RecordItem[];
  weights: { item: T.RecordItem; date: string; kg: number }[];
  upcoming: T.Visit[];
  plans: { visit_id: string; starts_at: string; items: T.PlanItem[] }[];
  /** Nothing medical or paid for hangs on this pet yet, so it can still be removed. */
  can_remove: boolean;
};

export async function getPet(id: string): Promise<PetDetail | null> {
  const s = await openOwnerStore();
  const pet = byId(await getPets(), id);
  if (!pet) return null;
  const today = dayKey(new Date().toISOString(), s.viewer.profile.timezone);
  const items = inOwnerUnit(s, s.items.filter((i) => i.pet_id === id));
  const confirmed = (kind: RecordItemKind) => items.filter((i) => i.kind === kind && i.confirmed);
  const visits = s.visits.filter((v) => v.pet_id === id);
  return {
    pet,
    clinic: byId(s.clinics, pet.clinic_id),
    records: s.records.filter((r) => r.pet_id === id).toSorted((a, b) => b.created_at.localeCompare(a.created_at)),
    timeline: timeline(items, s.records, visits, s.viewer.profile.timezone),
    allergies: confirmed("allergy"),
    medicines: confirmed("medicine").filter((i) => !i.data.ended_on || i.data.ended_on > today),
    weights: weightHistory(items),
    upcoming: visits.filter((v) => isUpcoming(v, Date.now())).sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
    can_remove: canRemovePet(s, id),
    // Active: something is still to do, or the next check is still ahead.
    plans: visits.filter((v) => v.summary && v.plan.length && (v.plan.some((i) => !i.done) || (v.summary.next_check ?? "") >= today)).map((v) => ({ visit_id: v.id, starts_at: v.starts_at, items: v.plan })),
  };
}

/** Weights in the unit the owner chose. Review keeps the unit on the paper, because it is compared with the file. */
const inOwnerUnit = (s: OwnerStore, items: T.RecordItem[]) => items.map((i) => (i.kind === "weight" ? { ...i, data: weightIn(i.data, s.viewer.profile.weight_unit) } : i));

/** Opens the uploaded file at the page an item was read from. */
const sourceLink = (record: T.RecordFile | null, page: number | null) => record && `${record.url}#page=${page ?? 1}`;

function timeline(items: T.RecordItem[], records: T.RecordFile[], visits: T.Visit[], tz: string): T.TimelineEvent[] {
  return [
    ...items.map((i) => ({
      id: i.id, type: i.kind, title: i.data.name, date: i.date, source: i.source, confirmed: i.confirmed, item: i,
      detail: [i.data.dose, i.data.frequency, [i.data.value, i.data.unit].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null,
      href: i.confirmed ? sourceLink(byId(records, i.record_id), i.source_page) : `/app/pets/${i.pet_id}/records/new`,
    })),
    ...visits.filter((v) => v.status === "completed").map((v) => ({
      id: v.id, type: "visit" as const, title: v.service_name, date: dayKey(v.starts_at, tz), source: "clinic" as const,
      confirmed: true, detail: v.summary?.headline ?? null, href: `/app/visits/${v.id}`, item: null,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

export async function getRecentEvents(): Promise<(T.TimelineEvent & { pet_id: string; pet_name: string })[]> {
  const s = await openOwnerStore();
  return s.pets
    .filter((p) => !p.deceased_at)
    .flatMap((p) => timeline(inOwnerUnit(s, s.items.filter((i) => i.pet_id === p.id && i.confirmed)), s.records, s.visits.filter((v) => v.pet_id === p.id), s.viewer.profile.timezone).map((e) => ({ ...e, pet_id: p.id, pet_name: p.name })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
}

export type ReviewEntry = { record: T.RecordFile; items: T.RecordItem[] };

/** Confirmed items come too, so the owner sees what is already saved from a file nobody could read. */
export async function getReview(petId: string): Promise<ReviewEntry[]> {
  const s = await openOwnerStore();
  return s.records
    .filter((r) => r.pet_id === petId && r.status !== "done")
    .map((record) => ({ record, items: s.items.filter((i) => i.record_id === record.id) }));
}

export type PetLook = Pick<T.Pet, "name" | "species" | "photo_path" | "deceased_at">;
const look = ({ name, species, photo_path, deceased_at }: T.Pet): PetLook => ({ name, species, photo_path, deceased_at });

type BookedReminder = T.Reminder & { booking: Pick<T.Visit, "id" | "starts_at"> | null };
/** Adds the visit booked from each reminder. The reminder is done once that visit is completed, and open again if the visit is cancelled, missed or expired. */
const withBooking = (s: OwnerStore): BookedReminder[] =>
  s.reminders.map((r) => {
    const booked = s.visits.filter((v) => v.reminder_id === r.id);
    const completed = booked.find((v) => v.status === "completed");
    const visit = completed ?? booked.find((v) => v.status === "booked" || v.status === "checked_in" || v.status === "in_progress");
    return { ...r, status: completed ? "done" : r.status, booking: visit ? { id: visit.id, starts_at: visit.starts_at } : null };
  });

export type ReminderRow = BookedReminder & { pet_name: string; pet: PetLook };

export async function getReminders(): Promise<ReminderRow[]> {
  const s = await openOwnerStore();
  return withBooking(s)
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

export const getClinicInvites = async () => (await openOwnerStore()).invites;

export async function getEstimate(id: string) {
  const s = await openOwnerStore();
  const estimate = byId(s.estimates, id);
  const clinic = byId(s.clinics, estimate?.clinic_id ?? null);
  const deposit = s.payments.find((p) => p.estimate_id === id && p.status === "paid") ?? null;
  return estimate && clinic ? { estimate, clinic, deposit, pet_name: petName(s, estimate.pet_id), pet_died: Boolean(byId(s.pets, estimate.pet_id)?.deceased_at) } : null;
}

export type ThreadRow = T.Thread & { pet_name: string; pet: PetLook; clinic: T.Clinic; visit_at: string | null };

export async function getThreads(): Promise<ThreadRow[]> {
  const s = await openOwnerStore();
  const last = (t: T.Thread) => t.messages.at(-1)?.created_at ?? "";
  return s.threads
    .flatMap((t) => {
      const clinic = byId(s.clinics, t.clinic_id);
      const pet = byId(s.pets, t.pet_id);
      return clinic && pet ? [{ ...t, clinic, pet_name: pet.name, pet: look(pet), visit_at: byId(s.visits, t.visit_id)?.starts_at ?? null }] : [];
    })
    .sort((a, b) => last(b).localeCompare(last(a)));
}

export async function getNotifications(): Promise<T.Notification[]> {
  const s = await openOwnerStore();
  return s.notifications.toSorted((a, b) => Number(Boolean(a.read_at)) - Number(Boolean(b.read_at)) || b.created_at.localeCompare(a.created_at));
}

/** Where the unread notifications lead. */
export const getUnreadLinks = async () => (await openOwnerStore()).notifications.filter((n) => !n.read_at).map((n) => n.href);

/** The start of the next visit that will be charged to this card, when no other card can pay for it. */
function chargedAt(s: OwnerStore, card: T.SavedCard) {
  if (byId(s.clinics, card.clinic_id)?.collect_at !== "after_visit" || s.cards.some((c) => c.clinic_id === card.clinic_id && c !== card)) return null;
  return s.visits.filter((v) => v.clinic_id === card.clinic_id && ["booked", "checked_in", "in_progress"].includes(v.status)).map((v) => v.starts_at).sort()[0] ?? null;
}

export async function getPayments() {
  const s = await openOwnerStore();
  const clinicName = (id: string) => byId(s.clinics, id)?.name ?? "";
  // A paused clinic takes no new bookings, so a time held there cannot be paid. A charge for a finished visit can.
  const payable = (p: T.Payment) => p.visit_id !== null && (p.status === "failed" || (p.status === "unpaid" && byId(s.clinics, p.clinic_id)?.status === "active"));
  return {
    payments: s.payments
      .map((p) => ({ ...p, pet_name: petName(s, p.pet_id), clinic_name: clinicName(p.clinic_id), payable: payable(p) }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    cards: s.cards.map((c) => ({ ...c, clinic_name: clinicName(c.clinic_id), charged_at: chargedAt(s, c) })),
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

/** What the owner answered for a visit. */
export const getAnswers = async (visitId: string) => (await openOwnerStore()).checks.find((c) => c.visit_id === visitId) ?? null;

export async function getRedFlags(): Promise<Partial<Record<Species, T.RedFlag[]>>> {
  const s = await openOwnerStore();
  return Object.fromEntries(s.pets.map((p) => [p.species, redFlags(s, p.species)]));
}
