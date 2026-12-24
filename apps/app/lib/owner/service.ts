import "server-only";
import type { z } from "zod";
import { canChange, DAY, dayKey, MINUTE, sameWeight, zonedTime } from "@repo/core/owner/logic";
import type * as schemas from "@repo/core/owner/schemas";
import { decide, type Decision } from "@repo/core/rules/engine";
import { audit } from "@/lib/audit";
import { fail, ok, type Result } from "@/lib/result";
import { newId, openSlots, redFlags, SAMPLE_FILE, type OwnerStore } from "./sample";
import type * as T from "./types";

// What each owner action does. To connect the database, replace the bodies and keep the arguments and results.

type Input<Name extends keyof typeof schemas> = (typeof schemas)[Name] extends z.ZodType ? z.output<(typeof schemas)[Name]> : never;

const now = () => new Date().toISOString();
const byId = <Row extends { id: string }>(rows: Row[], id: string | null) => rows.find((r) => r.id === id);
const missing = () => fail("not_found");

function log(s: OwnerStore, action: string, entity: string, entity_id: string, before: unknown, after: unknown) {
  audit(s.audit, { actor: s.viewer.profile.email, action, entity, entity_id, before, after });
}

function notify(s: OwnerStore, n: Pick<T.Notification, "kind" | "payload" | "href">) {
  s.notifications.unshift({ ...n, id: newId(), created_at: now(), read_at: null });
}

// Onboarding: each step is saved, so leaving and coming back continues where the owner stopped.

export function saveLocation(s: OwnerStore, place: Input<"locationSchema">, timezone: string): Result {
  log(s, "profile.update", "profiles", s.viewer.profile.email, { ...s.viewer.profile }, { ...place, timezone });
  Object.assign(s.viewer.profile, place, { timezone });
  s.members.filter((m) => m.is_you).forEach((m) => (m.name = place.full_name));
  s.viewer.onboarding_step = 2;
  return ok();
}

export function saveHousehold(s: OwnerStore, { household_name }: Input<"householdSchema">): Result {
  s.viewer.household_name = household_name;
  s.viewer.onboarding_step = 3;
  return ok();
}

export function saveFirstPet(s: OwnerStore, pet: Input<"petSchema">, photo: string | null): Result {
  createPet(s, pet, photo);
  s.viewer.onboarding_step = 4;
  return ok();
}

export function finishClinicStep(s: OwnerStore): Result {
  s.viewer.onboarding_step = 5;
  return ok();
}

function grantConsent(s: OwnerStore, kind: T.ConsentKind, clinic?: T.Clinic) {
  const consent = { id: newId(), kind, clinic_id: clinic?.id ?? null, clinic_name: clinic?.name ?? null, granted_at: now(), revoked_at: null };
  s.settings.consents.push(consent);
  log(s, "consent.grant", "consents", consent.id, null, consent);
}

const isSharing = (s: OwnerStore, clinicId: string) => s.settings.consents.some((c) => c.kind === "records_share" && c.clinic_id === clinicId && !c.revoked_at);

export function saveConsents(s: OwnerStore, kinds: T.ConsentKind[]): Result {
  for (const kind of kinds) {
    // Sharing is given to one clinic at a time, so it can be taken back from just that one.
    if (kind === "records_share") s.clinics.filter((c) => s.linked.includes(c.id)).forEach((c) => grantConsent(s, kind, c));
    else grantConsent(s, kind);
  }
  s.viewer.onboarding_step = 6;
  return ok();
}

// Clinics

export function searchClinics(s: OwnerStore, text: string): Result<{ id: string; name: string; city: string }[]> {
  const q = text.toLowerCase();
  return ok(s.clinics.filter((c) => `${c.name} ${c.city}`.toLowerCase().includes(q) || c.invite_code.toLowerCase() === q).map(({ id, name, city }) => ({ id, name, city })));
}

export function linkClinic(s: OwnerStore, clinicId: string): Result {
  if (!byId(s.clinics, clinicId)) return missing();
  if (!s.linked.includes(clinicId)) s.linked.push(clinicId);
  s.pets.forEach((p) => (p.clinic_id ??= clinicId));
  log(s, "patient_link.create", "patient_links", clinicId, null, { clinic_id: clinicId });
  return ok();
}

/** Also ends record sharing, so linking the same clinic again later asks again. */
export function unlinkClinic(s: OwnerStore, clinicId: string): Result {
  s.linked = s.linked.filter((c) => c !== clinicId);
  s.pets.filter((p) => p.clinic_id === clinicId).forEach((p) => (p.clinic_id = s.linked[0] ?? null));
  s.settings.consents.filter((c) => c.clinic_id === clinicId).forEach((c) => revokeConsent(s, c.id));
  log(s, "patient_link.remove", "patient_links", clinicId, { clinic_id: clinicId }, null);
  return ok();
}

/** Lets a linked clinic see the pets' records. */
export function shareRecords(s: OwnerStore, clinicId: string): Result {
  const clinic = byId(s.clinics, clinicId);
  if (!clinic || !s.linked.includes(clinicId)) return missing();
  if (!isSharing(s, clinicId)) grantConsent(s, "records_share", clinic);
  return ok();
}

// shortcut: nothing is sent yet, send the invite with Resend once lib/email exists
export const inviteClinic = (): Result => ok();

// Pets

function addWeight(s: OwnerStore, pet_id: string, kg: number) {
  s.items.push({
    id: newId(), record_id: null, pet_id, kind: "weight", data: { name: "Weight", value: String(kg), unit: "kg" }, date: dayKey(now(), s.viewer.profile.timezone),
    source: "owner", source_page: null, source_quote: null, confidence: null, confirmed: true,
  });
}

export function createPet(s: OwnerStore, input: Input<"petSchema">, photo_path: string | null): Result<{ id: string }> {
  const pet: T.Pet = {
    ...input, id: newId(), photo_path, deceased_at: null, clinic_id: s.linked[0] ?? null, insurance: null,
    care_card: { feeding: "", medicines: "", behaviour: "", contacts: "" },
  };
  s.pets.push(pet);
  if (pet.weight_kg) addWeight(s, pet.id, pet.weight_kg);
  log(s, "pet.create", "pets", pet.id, null, input);
  return ok({ id: pet.id });
}

export function updatePet(s: OwnerStore, petId: string, form: Input<"petSchema">, photo_path: string | null): Result {
  const pet = byId(s.pets, petId);
  if (!pet) return missing();
  const untouched = pet.weight_kg && form.weight_kg && sameWeight(pet.weight_kg, form.weight_kg, s.viewer.profile.weight_unit);
  const input = untouched ? { ...form, weight_kg: pet.weight_kg } : form;
  if (input.weight_kg && input.weight_kg !== pet.weight_kg) addWeight(s, petId, input.weight_kg);
  log(s, "pet.update", "pets", petId, { ...pet }, input);
  Object.assign(pet, input, { photo_path });
  return ok();
}

export function saveInsurance(s: OwnerStore, petId: string, insurance: Input<"insuranceSchema">): Result {
  const pet = byId(s.pets, petId);
  if (!pet) return missing();
  const after = insurance.provider ? insurance : null;
  log(s, "pet.insurance", "pets", petId, pet.insurance, after);
  pet.insurance = after;
  return ok();
}

export function saveCareCard(s: OwnerStore, petId: string, card: Input<"careCardSchema">): Result {
  const pet = byId(s.pets, petId);
  if (!pet) return missing();
  log(s, "pet.care_card", "pets", petId, pet.care_card, card);
  pet.care_card = card;
  return ok();
}

/** Stops every reminder and closes share links. Records stay. */
export function markPassedAway(s: OwnerStore, petId: string): Result {
  const pet = byId(s.pets, petId);
  if (!pet) return missing();
  pet.deceased_at = now();
  s.reminders = s.reminders.filter((r) => r.pet_id !== petId);
  s.links.filter((l) => l.pet_id === petId).forEach((l) => (l.revoked_at ??= now()));
  log(s, "pet.passed_away", "pets", petId, { deceased_at: null }, { deceased_at: pet.deceased_at });
  return ok();
}

export function setPlanItem(s: OwnerStore, visitId: string, itemId: string, done: boolean): Result {
  const item = byId(byId(s.visits, visitId)?.plan ?? [], itemId);
  if (!item) return missing();
  item.done = done;
  return ok();
}

// Records

// shortcut: only names arrive and reading is faked, return signed upload links (getUploadUrl) once storage exists
export function uploadRecords(s: OwnerStore, petId: string, files: { name: string }[]): Result {
  if (!byId(s.pets, petId)) return missing();
  for (const f of files) {
    const id = newId();
    s.records.unshift({ id, pet_id: petId, file_name: f.name, status: "processing", created_at: now(), url: SAMPLE_FILE, ready_at: Date.now() + 3000 });
    log(s, "record.upload", "records", id, null, { pet_id: petId });
  }
  return ok();
}

const itemData = ({ name, value, unit, dose, frequency }: Input<"itemSchema">) => ({ name, value, unit, dose, frequency });

function closeRecord(s: OwnerStore, recordId: string) {
  const record = byId(s.records, recordId);
  if (record && !s.items.some((i) => i.record_id === recordId && !i.confirmed)) record.status = "done";
}

export function confirmRecordItems(s: OwnerStore, recordId: string, itemIds: string[], edits: Record<string, Input<"itemSchema">>): Result {
  for (const item of s.items.filter((i) => i.record_id === recordId && itemIds.includes(i.id))) {
    const before = { ...item };
    const edit = edits[item.id];
    if (edit) Object.assign(item, { kind: edit.kind, date: edit.date, data: itemData(edit) });
    item.confirmed = true;
    log(s, "record_item.confirm", "record_items", item.id, before, { ...item });
  }
  closeRecord(s, recordId);
  return ok();
}

export function discardRecordItems(s: OwnerStore, recordId: string, itemIds: string[]): Result {
  const gone = s.items.filter((i) => i.record_id === recordId && !i.confirmed && itemIds.includes(i.id));
  s.items = s.items.filter((i) => !gone.includes(i));
  gone.forEach((i) => log(s, "record_item.discard", "record_items", i.id, i, null));
  closeRecord(s, recordId);
  return ok();
}

export function addRecordItem(s: OwnerStore, petId: string, recordId: string, input: Input<"itemSchema">): Result {
  const record = byId(s.records, recordId);
  if (!record || !byId(s.pets, petId)) return missing();
  const item: T.RecordItem = {
    id: newId(), record_id: recordId, pet_id: petId, kind: input.kind, data: itemData(input), date: input.date, source: "owner",
    source_page: null, source_quote: null, confidence: null, confirmed: true,
  };
  s.items.push(item);
  log(s, "record_item.create", "record_items", item.id, null, item);
  return ok();
}

/** For a file nobody could read: the owner has typed in everything they want from it. */
export function finishRecord(s: OwnerStore, recordId: string): Result {
  const record = byId(s.records, recordId);
  if (!record || record.status !== "failed") return missing();
  log(s, "record.finish", "records", recordId, { status: record.status }, { status: "done" });
  record.status = "done";
  return ok();
}

// Sharing

// shortcut: the link opens nothing and its token is not kept, store the token's hash once share_links exists
export function createShareLink(s: OwnerStore, petId: string, scope: T.ShareScope, hours: number): Result<{ url: string }> {
  if (!byId(s.pets, petId)) return missing();
  const link = { id: newId(), pet_id: petId, scope, expires_at: new Date(Date.now() + hours * 60 * MINUTE).toISOString(), revoked_at: null, views: 0 };
  s.links.unshift(link);
  log(s, "share_link.create", "share_links", link.id, null, { pet_id: petId, scope, expires_at: link.expires_at });
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
  return ok({ url: `https://app.example.com/share/${token}` });
}

export function revokeShareLink(s: OwnerStore, linkId: string): Result {
  const link = byId(s.links, linkId);
  if (!link) return missing();
  link.revoked_at ??= now();
  log(s, "share_link.revoke", "share_links", linkId, { revoked_at: null }, { revoked_at: link.revoked_at });
  return ok();
}

// Symptom check

export function tellClinic(s: OwnerStore, petId: string, flagId: string, topic: string): Result {
  const pet = byId(s.pets, petId);
  const flag = pet && byId(redFlags(pet.species), flagId);
  if (!pet || !flag) return missing();
  if (!pet.clinic_id) return fail("no_clinic");
  s.threads.unshift({
    id: newId(), clinic_id: pet.clinic_id, pet_id: petId, visit_id: null, topic,
    messages: [{ id: newId(), from: "owner", sender_name: s.viewer.profile.full_name, body: flag.text, photos: [], created_at: now() }],
  });
  return ok();
}

export type CheckOutcome = { check_id: string; options: ("video" | "in_person" | "message")[]; decision: Decision };

export function submitCheckIn(s: OwnerStore, answers: Input<"checkInSchema">): Result<CheckOutcome> {
  const pet = byId(s.pets, answers.pet_id);
  if (!pet) return missing();
  const visit = s.visits.find((v) => v.id === answers.visit_id && v.pet_id === pet.id);
  const clinicId = visit?.clinic_id ?? pet.clinic_id;
  if (!clinicId) return fail("no_clinic");
  const decision = rulesFor(s, pet, clinicId);
  const check: T.CheckIn = { id: newId(), pet_id: pet.id, problem: answers.problem, details: answers.details, since: answers.since, eating: answers.eating, photos: answers.attachments.length };
  s.checks.push(check);
  if (visit) Object.assign(visit, { intake_done: true, photos: visit.photos + check.photos });
  log(s, "check_in.submit", "check_ins", check.id, null, { pet_id: pet.id, visit_id: visit?.id ?? null });
  return ok({ check_id: check.id, options: decision.mode === "IN_PERSON_REQUIRED" ? ["in_person", "message"] : ["video", "in_person", "message"], decision });
}

// Booking

/** Loads what the rules engine needs. The engine itself is pure and lives in packages/core. */
function rulesFor(s: OwnerStore, pet: T.Pet, clinicId: string, at = now(), vetId?: string): Decision {
  const { country, subdivision, timezone } = s.viewer.profile;
  const vets = byId(s.clinics, clinicId)?.vets ?? [];
  const seen = s.visits.filter((v) => v.pet_id === pet.id && v.clinic_id === clinicId && v.status === "completed");
  const last = (mode: T.Visit["mode"]) => seen.filter((v) => v.mode === mode).map((v) => dayKey(v.starts_at, timezone)).sort().at(-1) ?? null;
  return decide(
    {
      petRegion: { country, subdivision },
      licenseRegions: vets.filter((v) => !vetId || v.id === vetId).flatMap((v) => v.license_regions),
      vcpr: { lastInPersonAt: last("in_person"), lastVideoAt: last("video") },
      isNewPatient: seen.length === 0,
      at: dayKey(at, timezone),
    },
    s.rules,
  );
}

/** The same decision createBooking saves, once a vet and a time are chosen. Before that: any vet, today. */
export function checkRules(s: OwnerStore, petId: string, clinicId: string, vetId: string | null, startsAt: string | null): Result<Decision> {
  const pet = byId(s.pets, petId);
  return pet ? ok(rulesFor(s, pet, clinicId, startsAt ?? undefined, vetId ?? undefined)) : missing();
}

export function getSlots(s: OwnerStore, clinicId: string, serviceId: string, vetId: string | null): Result<T.Slot[]> {
  const clinic = byId(s.clinics, clinicId);
  const service = byId(clinic?.services ?? [], serviceId);
  return clinic && service ? ok(openSlots(s, clinic, service.duration_min, vetId)) : missing();
}

/** Saves the rules decision and holds the slot, before any payment. */
export function createBooking(s: OwnerStore, b: Input<"bookingSchema">): Result<{ visit_id: string; hold_expires_at: string }> {
  const pet = byId(s.pets, b.pet_id);
  const clinic = byId(s.clinics, b.clinic_id);
  const service = byId(clinic?.services ?? [], b.service_id);
  const vet = byId(clinic?.vets ?? [], b.vet_id);
  const check = s.checks.find((c) => c.id === b.check_id && c.pet_id === b.pet_id);
  if (!pet || pet.deceased_at || !clinic || !service || !vet) return missing();
  const starts_at = new Date(b.starts_at).toISOString();
  if (!openSlots(s, clinic, service.duration_min, vet.id).some((slot) => slot.starts_at === starts_at)) return fail("slot_taken");
  const decision = rulesFor(s, pet, clinic.id, starts_at, vet.id);
  if (service.mode === "video" && decision.mode === "IN_PERSON_REQUIRED") return fail("needs_exam");

  // shortcut: nothing frees a hold that ran out, let the holds job expire it once app/api/cron exists
  const hold_expires_at = new Date(Date.now() + 10 * MINUTE).toISOString();
  const visit: T.Visit = {
    id: newId(), pet_id: pet.id, clinic_id: clinic.id, service_id: service.id, vet_id: vet.id, vet_name: vet.name, service_name: service.name,
    mode: service.mode, starts_at, ends_at: new Date(Date.parse(starts_at) + service.duration_min * MINUTE).toISOString(),
    status: "pending_payment", hold_expires_at, price_cents: service.price_cents, currency: service.currency, reason: b.reason,
    intake_done: Boolean(check), photos: check?.photos ?? 0, summary: null, plan: [], estimate_id: null, receipt_url: null, rating: null,
  };
  s.decisions.push({ ...decision, visit_id: visit.id });
  s.visits.push(visit);
  log(s, "visit.hold", "visits", visit.id, null, { starts_at, service_id: service.id });
  return ok({ visit_id: visit.id, hold_expires_at });
}

// shortcut: stands in for Stripe and sends no confirmation email, delete it once the payment webhook marks visits as booked and emails the owner
export function samplePayVisit(s: OwnerStore, visitId: string): Result {
  const visit = byId(s.visits, visitId);
  const clinic = byId(s.clinics, visit?.clinic_id ?? null);
  if (!visit || !clinic) return missing();
  // The charge after a visit did not go through, and the owner pays it now.
  const owed = s.payments.find((p) => p.visit_id === visitId && p.status === "failed");
  if (visit.status === "completed" && owed) {
    visit.receipt_url = `https://example.com/receipt/${visit.id}`;
    Object.assign(owed, { status: "paid", receipt_url: visit.receipt_url });
    log(s, "payment.pay", "payments", owed.id, { status: "failed" }, { status: "paid" });
    return ok();
  }
  if (visit.status !== "pending_payment") return missing();
  Object.assign(visit, { status: "booked", hold_expires_at: null });
  const open = s.payments.find((p) => p.visit_id === visitId && p.status === "unpaid");
  s.payments = s.payments.filter((p) => p !== open);
  if (clinic.collect_at === "after_visit") {
    s.cards.push({ id: newId(), clinic_id: clinic.id, brand: "Visa", last4: "4242" });
  } else {
    visit.receipt_url = `https://example.com/receipt/${visit.id}`;
    s.payments.push({
      id: newId(), pet_id: visit.pet_id, clinic_id: clinic.id, visit_id: visitId, kind: "charge", description: visit.service_name, amount_cents: visit.price_cents,
      currency: visit.currency, status: "paid", receipt_url: visit.receipt_url, created_at: now(),
    });
  }
  notify(s, { kind: "visit", payload: { name: visit.service_name }, href: `/app/visits/${visitId}` });
  log(s, "visit.book", "visits", visitId, { status: "pending_payment" }, { status: "booked" });
  return ok();
}

export function cancelVisit(s: OwnerStore, visitId: string): Result {
  const visit = byId(s.visits, visitId);
  const clinic = byId(s.clinics, visit?.clinic_id ?? null);
  if (!visit || !clinic) return missing();
  if (visit.status !== "pending_payment" && !canChange(visit, clinic.cancel_cutoff_hours, Date.now())) return fail("too_late");
  log(s, "visit.cancel", "visits", visitId, { status: visit.status }, { status: "cancelled" });
  visit.status = "cancelled";
  s.payments = s.payments.filter((p) => !(p.visit_id === visitId && p.status === "unpaid"));
  // shortcut: no money moves here, ask Stripe for the refund and let the webhook write this row once lib/stripe exists
  const paid = s.payments.find((p) => p.visit_id === visitId && p.status === "paid");
  if (paid && clinic.refund_percent > 0) s.payments.push({ ...paid, id: newId(), kind: "refund", status: "refunded", amount_cents: Math.round((paid.amount_cents * clinic.refund_percent) / 100), created_at: now() });
  return ok();
}

export function rescheduleVisit(s: OwnerStore, visitId: string, startsAt: string): Result {
  const visit = byId(s.visits, visitId);
  const clinic = byId(s.clinics, visit?.clinic_id ?? null);
  if (!visit || !clinic) return missing();
  if (!canChange(visit, clinic.cancel_cutoff_hours, Date.now())) return fail("too_late");
  const length = Date.parse(visit.ends_at) - Date.parse(visit.starts_at);
  const starts_at = new Date(startsAt).toISOString();
  if (!openSlots(s, clinic, length / MINUTE, visit.vet_id).some((slot) => slot.starts_at === starts_at)) return fail("slot_taken");
  const pet = byId(s.pets, visit.pet_id);
  if (pet && visit.mode === "video" && rulesFor(s, pet, clinic.id, starts_at, visit.vet_id).mode === "IN_PERSON_REQUIRED") return fail("needs_exam");
  log(s, "visit.reschedule", "visits", visitId, { starts_at: visit.starts_at }, { starts_at });
  Object.assign(visit, { starts_at, ends_at: new Date(Date.parse(starts_at) + length).toISOString() });
  return ok();
}

// shortcut: null means there is no video room yet, mint a Daily meeting token here once lib/daily exists
export const getJoinToken = (): Result<{ url: string; token: string } | null> => ok(null);

export function rateVisit(s: OwnerStore, visitId: string, stars: number, comment: string): Result {
  const visit = byId(s.visits, visitId);
  if (!visit) return missing();
  visit.rating = { stars, comment };
  return ok();
}

// Estimates

// shortcut: records the deposit as paid without a charge, let the Stripe webhook write both changes once lib/stripe exists
export function acceptEstimate(s: OwnerStore, estimateId: string): Result {
  const e = byId(s.estimates, estimateId);
  if (!e || e.status !== "sent") return missing();
  e.status = "accepted";
  s.payments.push({
    id: newId(), pet_id: e.pet_id, clinic_id: e.clinic_id, visit_id: null, kind: "deposit", description: e.items[0]?.label ?? "", amount_cents: e.deposit_cents,
    currency: e.currency, status: "paid", receipt_url: `https://example.com/receipt/${e.id}`, created_at: now(),
  });
  log(s, "estimate.accept", "estimates", e.id, { status: "sent" }, { status: "accepted" });
  return ok();
}

export function declineEstimate(s: OwnerStore, estimateId: string, reason: string): Result {
  const e = byId(s.estimates, estimateId);
  if (!e || e.status !== "sent") return missing();
  e.status = "declined";
  log(s, "estimate.decline", "estimates", e.id, { status: "sent" }, { status: "declined", reason });
  return ok();
}

// Messages

/** A conversation belongs to one visit, or else to a topic. */
export function openThread(s: OwnerStore, petId: string, clinicId: string, topic: string, visitId: string | null): Result<{ id: string }> {
  if (!byId(s.pets, petId) || !byId(s.clinics, clinicId)) return missing();
  const existing = s.threads.find((t) => t.pet_id === petId && t.clinic_id === clinicId && t.visit_id === visitId && (visitId || t.topic === topic));
  if (existing) return ok({ id: existing.id });
  const thread: T.Thread = { id: newId(), clinic_id: clinicId, pet_id: petId, visit_id: visitId, topic, messages: [] };
  s.threads.unshift(thread);
  return ok({ id: thread.id });
}

export function sendMessage(s: OwnerStore, threadId: string, { body, photos }: Input<"messageSchema">): Result {
  const thread = byId(s.threads, threadId);
  if (!thread) return missing();
  thread.messages.push({ id: newId(), from: "owner", sender_name: s.viewer.profile.full_name, body, photos, created_at: now() });
  return ok();
}

// Reminders and notifications

export function snoozeReminder(s: OwnerStore, reminderId: string): Result {
  const reminder = byId(s.reminders, reminderId);
  if (!reminder) return missing();
  reminder.snoozed_until = new Date(Date.now() + 7 * DAY).toISOString();
  return ok();
}

/** Marks one notification as read, or all of them when no id is given. */
export function markNotificationsRead(s: OwnerStore, id: string | null): Result {
  s.notifications.filter((n) => !id || n.id === id).forEach((n) => (n.read_at ??= now()));
  return ok();
}

// Household

// shortcut: no email is sent, send the invite with Resend once lib/email exists
export function inviteMember(s: OwnerStore, input: Input<"inviteSchema">): Result {
  if (s.members.some((m) => m.email === input.email)) return fail("already_member");
  // The last day counts in full, in the owner's own time zone.
  const until = input.role === "sitter" ? zonedTime(input.expires_at, 23, 59, s.viewer.profile.timezone) : null;
  if (until !== null && !(until >= Date.now())) return fail("day_over"); // written this way so a broken date is refused too
  const member: T.Member = {
    id: newId(), name: input.email, email: input.email, role: input.role, pending: true, is_you: false,
    expires_at: until === null ? null : new Date(until).toISOString(),
  };
  s.members.push(member);
  log(s, "household_member.invite", "household_members", member.id, null, { role: member.role, expires_at: member.expires_at });
  return ok();
}

export function removeMember(s: OwnerStore, memberId: string): Result {
  const member = byId(s.members, memberId);
  if (!member) return missing();
  if (member.role === "owner") return fail("not_allowed");
  s.members = s.members.filter((m) => m !== member);
  log(s, "household_member.remove", "household_members", memberId, { role: member.role }, null);
  return ok();
}

// Account

export function removeCard(s: OwnerStore, cardId: string): Result {
  const card = byId(s.cards, cardId);
  if (!card) return missing();
  log(s, "card.remove", "cards", cardId, card, null);
  s.cards = s.cards.filter((c) => c !== card);
  return ok();
}

/** Returns true when the new email still has to be confirmed from the message sent to it. */
// shortcut: that message is not sent and the new address is not kept, use Supabase's email change once sign-in exists
export function updateProfile(s: OwnerStore, { email, ...rest }: Input<"profileSchema">, avatar_path: string | null): Result<{ confirm_email: boolean }> {
  const { profile } = s.viewer;
  log(s, "profile.update", "profiles", profile.email, { ...profile }, rest);
  Object.assign(profile, rest, { avatar_path });
  return ok({ confirm_email: email !== profile.email });
}

export function savePreferences(s: OwnerStore, notifyBy: T.NotifyMatrix): Result {
  s.settings.notify = notifyBy;
  return ok();
}

// shortcut: a made-up key, and any six digits pass. Use Supabase's TOTP enroll and verify once sign-in exists
export const startTwoFactor = (s: OwnerStore): Result<{ key: string; uri: string }> => {
  const key = "JBSWY3DPEHPK3PXP";
  return ok({ key, uri: `otpauth://totp/${encodeURIComponent(s.viewer.profile.email)}?secret=${key}` });
};
export const confirmTwoFactor = (s: OwnerStore): Result => switchOption(s, "two_factor", true);

/** Two-factor only turns on through confirmTwoFactor, with a code. */
// shortcut: only flips the switch, add the Google step once sign-in exists
export const setAccountOption = (s: OwnerStore, option: "two_factor" | "google_linked", on: boolean): Result =>
  option === "two_factor" && on ? fail("not_allowed") : switchOption(s, option, on);

function switchOption(s: OwnerStore, option: "two_factor" | "google_linked", on: boolean): Result {
  log(s, `account.${option}`, "profiles", s.viewer.profile.email, { [option]: s.settings[option] }, { [option]: on });
  s.settings[option] = on;
  return ok();
}

// shortcut: this browser stays signed in, end its session too and go to /sign-in once sign-in exists
export function signOutEverywhere(s: OwnerStore): Result {
  log(s, "account.sign_out_everywhere", "profiles", s.viewer.profile.email, { sessions: s.settings.sessions.length }, { sessions: 1 });
  s.settings.sessions = s.settings.sessions.filter((x) => x.current);
  return ok();
}

export function revokeConsent(s: OwnerStore, consentId: string): Result {
  const consent = byId(s.settings.consents, consentId);
  if (!consent) return missing();
  if (consent.revoked_at) return ok();
  consent.revoked_at = now();
  log(s, "consent.revoke", "consents", consentId, { revoked_at: null }, { revoked_at: consent.revoked_at });
  return ok();
}

// shortcut: the uploaded files are not included, zip them with the JSON once storage exists
export const exportMyData = ({ viewer, members, pets, records, items, reminders, visits, estimates, payments, threads, links, settings }: OwnerStore): Result<{ json: string }> =>
  ok({ json: JSON.stringify({ profile: viewer.profile, household: { name: viewer.household_name, members }, pets, records, items, reminders, visits, estimates, payments, messages: threads, share_links: links, consents: settings.consents }, null, 2) });

// shortcut: only stores the date, close the account and erase it after 30 days once sign-in and the nightly job exist
export function deleteAccount(s: OwnerStore): Result {
  s.settings.deletion_requested_at ??= now();
  log(s, "account.delete", "profiles", s.viewer.profile.email, null, { deletion_requested_at: s.settings.deletion_requested_at });
  return ok();
}

export function keepAccount(s: OwnerStore): Result {
  log(s, "account.keep", "profiles", s.viewer.profile.email, { deletion_requested_at: s.settings.deletion_requested_at }, { deletion_requested_at: null });
  s.settings.deletion_requested_at = null;
  return ok();
}
