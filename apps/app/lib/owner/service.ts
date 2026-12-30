import "server-only";
import type { z } from "zod";
import { canAnswer, canChange, DAY, dayKey, deathDayProblem, isOwnItem, MINUTE, sameWeight, weightHistory, zonedTime } from "@repo/core/owner/logic";
import type * as schemas from "@repo/core/owner/schemas";
import { CONSENT_VERSION } from "@repo/core/owner/schemas";
import { decide, type Decision } from "@repo/core/rules/engine";
import { fillBlanks } from "@/lib/admin/logic";
import { audit } from "@/lib/audit";
import { fail, ok, type Result } from "@/lib/result";
import { addNotification, newId, openSlots, recordLink, redFlags, SAMPLE_FILE, type OwnerStore } from "./sample";
import type * as T from "./types";

// What each owner action does. To connect the database, replace the bodies and keep the arguments and results.

type Input<Name extends keyof typeof schemas> = (typeof schemas)[Name] extends z.ZodType ? z.output<(typeof schemas)[Name]> : never;

const now = () => new Date().toISOString();
const byId = <Row extends { id: string }>(rows: Row[], id: string | null) => rows.find((r) => r.id === id);
const missing = () => fail("not_found");

function log(s: OwnerStore, action: string, entity: string, entity_id: string, before: unknown, after: unknown) {
  audit(s.audit, { actor: s.viewer.profile.email, action, entity, entity_id, before, after });
}

const notify = addNotification;

// Onboarding: each step is saved, so leaving and coming back continues where the owner stopped.

export function saveLocation(s: OwnerStore, place: Input<"locationSchema">, timezone: string): Result {
  log(s, "profile.update", "profiles", s.viewer.profile.email, { ...s.viewer.profile }, { ...place, timezone });
  // Only when the country changes, so coming back to this step keeps a unit the owner chose.
  if (place.country !== s.viewer.profile.country) s.viewer.profile.weight_unit = place.country === "US" ? "lb" : "kg";
  Object.assign(s.viewer.profile, place, { timezone });
  s.members.filter((m) => m.is_you).forEach((m) => (m.name = place.full_name));
  s.viewer.onboarding_step = 2;
  return ok();
}

export function saveHousehold(s: OwnerStore, household: Input<"householdSchema">): Result {
  renameHousehold(s, household);
  s.viewer.onboarding_step = 3;
  return ok();
}

export function saveFirstPet(s: OwnerStore, pet: Input<"petSchema">, photo: string | null): Result {
  // After going back, the pet is already there.
  const added = s.pets[0];
  if (added) {
    // Its only weight is the one typed on this step, so a correction replaces it.
    s.items = s.items.filter((i) => i.pet_id !== added.id);
    added.weight_kg = null;
    updatePet(s, added.id, pet, photo);
  } else createPet(s, pet, photo);
  s.viewer.onboarding_step = 4;
  return ok();
}

export function onboardingBack(s: OwnerStore): Result {
  if (s.viewer.onboarding_step > 5) return fail("not_allowed");
  s.viewer.onboarding_step = Math.max(1, s.viewer.onboarding_step - 1);
  return ok();
}

export function finishClinicStep(s: OwnerStore): Result {
  s.viewer.onboarding_step = 5;
  return ok();
}

function grantConsent(s: OwnerStore, kind: T.ConsentKind, clinic?: T.Clinic, visit_id?: string) {
  const consent = { id: newId(), kind, clinic_id: clinic?.id ?? null, clinic_name: clinic?.name ?? null, text_version: CONSENT_VERSION, granted_at: now(), revoked_at: null, visit_id };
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

export function searchClinics(s: OwnerStore, text: string): Result<{ id: string; name: string; city: string; linked: boolean }[]> {
  const q = text.toLowerCase();
  return ok(s.clinics.filter((c) => c.status === "active" && (`${c.name} ${c.city}`.toLowerCase().includes(q) || c.invite_code.toLowerCase() === q)).map(({ id, name, city }) => ({ id, name, city, linked: s.linked.includes(id) })));
}

/** A pet is given a clinic without asking only when there is no choice. */
const onlyClinic = (s: OwnerStore) => (s.linked.length === 1 ? s.linked[0] : null);

export function linkClinic(s: OwnerStore, clinicId: string): Result {
  if (byId(s.clinics, clinicId)?.status !== "active") return missing();
  if (s.linked.includes(clinicId)) return ok();
  s.linked.push(clinicId);
  s.pets.forEach((p) => (p.clinic_id ??= onlyClinic(s)));
  log(s, "patient_link.create", "patient_links", clinicId, null, { clinic_id: clinicId });
  return ok();
}

/** Also ends record sharing, so linking the same clinic again later asks again. */
export function unlinkClinic(s: OwnerStore, clinicId: string): Result {
  s.linked = s.linked.filter((c) => c !== clinicId);
  s.pets.forEach((p) => (p.clinic_id = (p.clinic_id === clinicId ? null : p.clinic_id) ?? onlyClinic(s)));
  s.settings.consents.filter((c) => c.kind === "records_share" && c.clinic_id === clinicId).forEach((c) => revokeConsent(s, c.id));
  log(s, "patient_link.remove", "patient_links", clinicId, { clinic_id: clinicId }, null);
  return ok();
}

/** The pet's clinic decides who to call in an emergency, who gets its messages, and where booking starts. */
export function setPetClinic(s: OwnerStore, petId: string, clinicId: string): Result {
  const pet = byId(s.pets, petId);
  if (!pet || pet.deceased_at || !s.linked.includes(clinicId)) return missing();
  log(s, "pet.clinic", "pets", petId, { clinic_id: pet.clinic_id }, { clinic_id: clinicId });
  pet.clinic_id = clinicId;
  return ok();
}

/** Lets a linked clinic see the pets' records. */
export function shareRecords(s: OwnerStore, clinicId: string): Result {
  const clinic = byId(s.clinics, clinicId);
  if (!clinic || !s.linked.includes(clinicId)) return missing();
  if (!isSharing(s, clinicId)) grantConsent(s, "records_share", clinic);
  return ok();
}

// shortcut: nothing is sent yet, send the invite with Resend here and in resendClinicInvite once lib/email exists
export function inviteClinic(s: OwnerStore, name: string, email: string): Result {
  if (s.invites.some((i) => i.email === email)) return fail("clinic_invited");
  const invite = { id: newId(), name, email, sent_at: now() };
  s.invites.push(invite);
  log(s, "clinic_invite.create", "clinic_invites", invite.id, null, invite);
  return ok();
}

export function resendClinicInvite(s: OwnerStore, inviteId: string): Result {
  const invite = byId(s.invites, inviteId);
  if (!invite) return missing();
  const sent_at = now();
  log(s, "clinic_invite.resend", "clinic_invites", inviteId, { sent_at: invite.sent_at }, { sent_at });
  invite.sent_at = sent_at;
  return ok();
}

/** The email that inviteClinic sends, from the admin's templates. The clinic's name and the link are still blank. */
export function getClinicInvite(s: OwnerStore): Result<{ subject: string; body: string }> {
  const { locale, full_name } = s.viewer.profile;
  const written = s.templates.filter((t) => t.kind === "clinic_invite");
  const email = written.find((t) => t.locale === locale) ?? written.find((t) => t.locale === "en-US");
  if (!email) return missing();
  const fill = (text: string) => fillBlanks(text, { owner_name: full_name });
  return ok({ subject: fill(email.subject), body: fill(email.body) });
}

// Pets

/** The weight on the profile is always the newest one in the record. Call it after any change to a weight. */
function syncWeight(s: OwnerStore, petId: string) {
  const pet = byId(s.pets, petId);
  if (pet) pet.weight_kg = weightHistory(s.items.filter((i) => i.pet_id === petId)).at(-1)?.kg ?? null;
}

function addWeight(s: OwnerStore, pet_id: string, kg: number) {
  s.items.push({
    id: newId(), record_id: null, pet_id, kind: "weight", data: { name: "Weight", value: String(kg), unit: "kg" }, date: dayKey(now(), s.viewer.profile.timezone),
    source: "owner", source_page: null, source_quote: null, confidence: null, confirmed: true,
  });
  syncWeight(s, pet_id);
}

export function createPet(s: OwnerStore, input: Input<"petSchema">, photo_path: string | null): Result<{ id: string }> {
  const pet: T.Pet = {
    ...input, id: newId(), photo_path, deceased_at: null, clinic_id: onlyClinic(s), insurance: null,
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
  // An emptied field changes nothing: the weights in the record are still there, and are removed there.
  const untouched = !form.weight_kg || (pet.weight_kg && sameWeight(pet.weight_kg, form.weight_kg, s.viewer.profile.weight_unit));
  const input = untouched ? { ...form, weight_kg: pet.weight_kg } : form;
  const weighed = input.weight_kg !== pet.weight_kg && input.weight_kg;
  log(s, "pet.update", "pets", petId, { ...pet }, input);
  Object.assign(pet, input, { photo_path });
  if (weighed) addWeight(s, petId, weighed);
  return ok();
}

/** Null removes it. */
export function saveInsurance(s: OwnerStore, petId: string, insurance: Input<"insuranceSchema"> | null): Result {
  const pet = byId(s.pets, petId);
  if (!pet) return missing();
  log(s, "pet.insurance", "pets", petId, pet.insurance, insurance);
  pet.insurance = insurance;
  return ok();
}

export function saveCareCard(s: OwnerStore, petId: string, card: Input<"careCardSchema">): Result {
  const pet = byId(s.pets, petId);
  if (!pet) return missing();
  log(s, "pet.care_card", "pets", petId, pet.care_card, card);
  pet.care_card = card;
  return ok();
}

/** Closes share links and lets go of times that were held but not paid. Records and booked visits stay. Also corrects the day later. */
// Reminders are kept, for undoing this. Whatever sends or lists them skips pets that have died.
export function markPassedAway(s: OwnerStore, petId: string, day: string): Result {
  const pet = byId(s.pets, petId);
  if (!pet) return missing();
  const { timezone } = s.viewer.profile;
  if (deathDayProblem(day, pet.dob, dayKey(now(), timezone))) return fail("invalid");
  const before = pet.deceased_at;
  pet.deceased_at = new Date(zonedTime(day, 12, 0, timezone)).toISOString();
  s.links.filter((l) => l.pet_id === petId).forEach((l) => (l.revoked_at ??= now()));
  s.visits.filter((v) => v.pet_id === petId && v.status === "pending_payment").forEach((v) => cancelVisit(s, v.id));
  log(s, "pet.passed_away", "pets", petId, { deceased_at: before }, { deceased_at: pet.deceased_at });
  return ok();
}

export function undoPassedAway(s: OwnerStore, petId: string): Result {
  const pet = byId(s.pets, petId);
  if (!pet) return missing();
  log(s, "pet.passed_away_undo", "pets", petId, { deceased_at: pet.deceased_at }, { deceased_at: null });
  pet.deceased_at = null;
  return ok();
}

/** Only a pet added by mistake can be removed. One with visits, money or conversations keeps its history. */
export const canRemovePet = (s: OwnerStore, petId: string) => ![s.visits, s.payments, s.estimates, s.threads].some((rows) => rows.some((r) => r.pet_id === petId));

export function removePet(s: OwnerStore, petId: string): Result {
  const pet = byId(s.pets, petId);
  if (!pet) return missing();
  if (!canRemovePet(s, petId)) return fail("not_allowed");
  const others = <Row extends { pet_id: string }>(rows: Row[]) => rows.filter((r) => r.pet_id !== petId);
  log(s, "pet.remove", "pets", petId, pet, null);
  s.pets = s.pets.filter((p) => p !== pet);
  s.records = others(s.records);
  s.items = others(s.items);
  s.reminders = others(s.reminders);
  s.links = others(s.links);
  s.checks = others(s.checks);
  s.notifications = s.notifications.filter((n) => !n.href.includes(petId));
  return ok();
}

export function setPlanItem(s: OwnerStore, visitId: string, itemId: string, done: boolean): Result {
  const item = byId(byId(s.visits, visitId)?.plan ?? [], itemId);
  if (!item) return missing();
  item.done = done;
  // The next check is also a reminder. Both are the same task.
  const reminder = item.kind === "next_check" && s.reminders.find((r) => r.visit_id === visitId);
  if (reminder) completeReminder(s, reminder.id, done);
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

const itemData = ({ kind, name, value, unit, dose, frequency, ended_on }: Input<"itemSchema">) => ({ name, value, unit, dose, frequency, ended_on: (kind === "medicine" && ended_on) || undefined });

/** The form lets tomorrow through, because it does not know the owner's time zone. */
const inFuture = (s: OwnerStore, ...days: (string | undefined)[]) => days.some((d) => d && d > dayKey(now(), s.viewer.profile.timezone));

/** Saves an item as confirmed and puts it last, because on one day the weight saved last counts. */
function saveItem(s: OwnerStore, item: T.RecordItem, input?: Input<"itemSchema">) {
  const weighed = item.kind === "weight";
  if (input) Object.assign(item, { kind: input.kind, date: input.date, data: itemData(input) });
  item.confirmed = true;
  s.items = [...s.items.filter((i) => i !== item), item];
  if (weighed || item.kind === "weight") syncWeight(s, item.pet_id);
}

const recordNotices = (s: OwnerStore, record: T.RecordFile) => s.notifications.filter((n) => n.href === recordLink(record));

/** The file needs nothing more from the owner, so its notice is settled too. */
function settleRecord(s: OwnerStore, record: T.RecordFile) {
  record.status = "done";
  recordNotices(s, record).forEach((n) => (n.read_at ??= now()));
}

function closeRecord(s: OwnerStore, recordId: string) {
  const record = byId(s.records, recordId);
  if (record && !s.items.some((i) => i.record_id === recordId && !i.confirmed)) settleRecord(s, record);
}

export function confirmRecordItems(s: OwnerStore, recordId: string, itemIds: string[], edits: Record<string, Input<"itemSchema">>): Result {
  const chosen = s.items.filter((i) => i.record_id === recordId && itemIds.includes(i.id));
  if (chosen.some((i) => inFuture(s, edits[i.id]?.date ?? i.date, edits[i.id]?.ended_on))) return fail("invalid");
  for (const item of chosen) {
    const before = { ...item };
    saveItem(s, item, edits[item.id]);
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

/** Without a record id the owner typed it in with no file behind it. */
export function addRecordItem(s: OwnerStore, petId: string, recordId: string | null, input: Input<"itemSchema">): Result {
  if (!byId(s.pets, petId) || (recordId && byId(s.records, recordId)?.pet_id !== petId)) return missing();
  if (inFuture(s, input.date, input.ended_on)) return fail("invalid");
  const item: T.RecordItem = {
    id: newId(), record_id: recordId, pet_id: petId, kind: input.kind, data: itemData(input), date: input.date, source: "owner",
    source_page: null, source_quote: null, confidence: null, confirmed: true,
  };
  saveItem(s, item);
  log(s, "record_item.create", "record_items", item.id, null, item);
  return ok();
}

export function updateRecordItem(s: OwnerStore, itemId: string, input: Input<"itemSchema">): Result {
  const item = byId(s.items, itemId);
  if (!item) return missing();
  if (!isOwnItem(item)) return fail("not_allowed");
  if (inFuture(s, input.date, input.ended_on)) return fail("invalid");
  const before = { ...item };
  saveItem(s, item, input);
  log(s, "record_item.update", "record_items", itemId, before, { ...item });
  return ok();
}

export function removeRecordItem(s: OwnerStore, itemId: string): Result {
  const item = byId(s.items, itemId);
  if (!item) return missing();
  if (!isOwnItem(item)) return fail("not_allowed");
  log(s, "record_item.remove", "record_items", itemId, item, null);
  s.items = s.items.filter((i) => i !== item);
  if (item.kind === "weight") syncWeight(s, item.pet_id);
  return ok();
}

/** Also for a medicine the clinic wrote down: the owner knows best what is still given. */
export function setMedicineStopped(s: OwnerStore, itemId: string, stopped: boolean): Result {
  const item = byId(s.items, itemId);
  if (!item || item.kind !== "medicine" || !item.confirmed) return missing();
  const { ended_on: before, ...data } = item.data;
  item.data = stopped ? { ...data, ended_on: dayKey(now(), s.viewer.profile.timezone) } : data;
  log(s, "record_item.stop", "record_items", itemId, { ended_on: before ?? null }, { ended_on: item.data.ended_on ?? null });
  return ok();
}

/** Takes everything read or typed from the file with it, because a wrong file means wrong items. */
// shortcut: only the rows go, delete the stored file too once storage exists
export function removeRecord(s: OwnerStore, recordId: string): Result {
  const record = byId(s.records, recordId);
  if (!record) return missing();
  const items = s.items.filter((i) => i.record_id === recordId);
  log(s, "record.remove", "records", recordId, { record, items }, null);
  const notices = recordNotices(s, record);
  s.notifications = s.notifications.filter((n) => !notices.includes(n));
  s.records = s.records.filter((r) => r !== record);
  s.items = s.items.filter((i) => !items.includes(i));
  if (items.some((i) => i.kind === "weight" && i.confirmed)) syncWeight(s, record.pet_id);
  return ok();
}

/** For a file nobody could read: the owner has typed in everything they want from it. */
export function finishRecord(s: OwnerStore, recordId: string): Result {
  const record = byId(s.records, recordId);
  if (!record || record.status !== "failed") return missing();
  log(s, "record.finish", "records", recordId, { status: record.status }, { status: "done" });
  settleRecord(s, record);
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

/** Always a new conversation, because each check is its own event. */
function startThread(s: OwnerStore, pet_id: string, clinic_id: string, topic: string, body: string, photos: string[]): Result<{ id: string }> {
  const id = newId();
  s.threads.unshift({ id, clinic_id, pet_id, visit_id: null, estimate_id: null, topic, messages: [{ id: newId(), from: "owner", sender_name: s.viewer.profile.full_name, body, photos, created_at: now() }] });
  return ok({ id });
}

export function tellClinic(s: OwnerStore, petId: string, flagId: string, topic: string): Result<{ id: string }> {
  const pet = byId(s.pets, petId);
  // The sign may have been reworded since the owner opened the check. The clinic must still hear about it.
  if (!pet || !s.redFlags.some((l) => (l.species === "all" || l.species === pet.species) && l.versions.some((v) => v.items.includes(flagId)))) return missing();
  if (!pet.clinic_id) return fail("no_clinic");
  return startThread(s, petId, pet.clinic_id, topic, flagId, []);
}

/** Sends the answers of a finished check as the first message. */
export function messageAboutCheck(s: OwnerStore, checkId: string, topic: string, write: (check: T.CheckIn) => string): Result<{ id: string }> {
  const check = byId(s.checks, checkId);
  const pet = byId(s.pets, check?.pet_id ?? null);
  if (!check || !pet) return missing();
  if (!pet.clinic_id) return fail("no_clinic");
  return startThread(s, pet.id, pet.clinic_id, topic, write(check), check.attachments.flatMap((a) => a.preview ?? []));
}

export type CheckOutcome = { check_id: string; options: ("video" | "in_person" | "message")[]; decision: Decision };

/** `signs` are the emergency signs the owner said no to. */
export function submitCheckIn(s: OwnerStore, answers: Input<"checkInSchema">, signs: string[]): Result<CheckOutcome> {
  const pet = byId(s.pets, answers.pet_id);
  if (!pet || pet.deceased_at) return missing();
  const visit = s.visits.find((v) => v.id === answers.visit_id && v.pet_id === pet.id && canAnswer(v, Date.now()));
  if (answers.visit_id && !visit) return missing();
  const clinicId = visit?.clinic_id ?? pet.clinic_id;
  if (!clinicId) return fail("no_clinic");
  const listed = redFlags(s, pet.species);
  if (!listed.length) return fail("check_off");
  if (listed.some((f) => !signs.includes(f.id))) return fail("new_signs");
  const decision = rulesFor(s, pet, clinicId);
  const saved = visit && s.checks.find((c) => c.visit_id === visit.id);
  const check: T.CheckIn = { ...answers, id: saved?.id ?? newId(), question: null };
  s.checks = [...s.checks.filter((c) => c !== saved), check];
  // Photos stay out of the audit log, only their number is kept.
  const row = (c: T.CheckIn) => ({ ...c, attachments: c.attachments.length });
  log(s, saved ? "check_in.update" : "check_in.submit", "check_ins", check.id, saved ? row(saved) : null, row(check));
  return ok({ check_id: check.id, options: byId(s.clinics, clinicId)?.status !== "active" ? ["message"] : decision.mode === "IN_PERSON_REQUIRED" ? ["in_person", "message"] : ["video", "in_person", "message"], decision });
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
  if (!clinic || !service) return missing();
  return clinic.status === "active" ? ok(openSlots(s, clinic, service.duration_min, vetId)) : fail("clinic_closed");
}

/** Saves the rules decision and holds the slot, before any payment. */
export function createBooking(s: OwnerStore, b: Input<"bookingSchema">): Result<{ visit_id: string; hold_expires_at: string }> {
  const pet = byId(s.pets, b.pet_id);
  const clinic = byId(s.clinics, b.clinic_id);
  const service = byId(clinic?.services ?? [], b.service_id);
  const vet = byId(clinic?.vets ?? [], b.vet_id);
  const check = s.checks.find((c) => c.id === b.check_id && c.pet_id === b.pet_id);
  if (!pet || pet.deceased_at || !clinic || !s.linked.includes(clinic.id) || !service || !vet) return missing();
  if (clinic.status !== "active") return fail("clinic_closed");
  const starts_at = new Date(b.starts_at).toISOString();
  if (!openSlots(s, clinic, service.duration_min, vet.id).some((slot) => slot.starts_at === starts_at)) return fail("slot_taken");
  const decision = rulesFor(s, pet, clinic.id, starts_at, vet.id);
  if (service.mode === "video" && decision.mode === "IN_PERSON_REQUIRED") return fail("needs_exam");

  // shortcut: expireHolds in sample.ts frees a hold that ran out, let the holds job do it once app/api/cron exists
  const hold_expires_at = new Date(Date.now() + 10 * MINUTE).toISOString();
  const visit: T.Visit = {
    id: newId(), pet_id: pet.id, clinic_id: clinic.id, service_id: service.id, vet_id: vet.id, vet_name: vet.name, service_name: service.name,
    mode: service.mode, starts_at, ends_at: new Date(Date.parse(starts_at) + service.duration_min * MINUTE).toISOString(),
    status: "pending_payment", hold_expires_at, price_cents: service.price_cents, currency: service.currency, reason: b.reason,
    reminder_id: s.reminders.find((r) => r.id === b.reminder_id && r.pet_id === pet.id)?.id ?? null, summary: null, plan: [], estimate_id: null, receipt_url: null, rating: null,
  };
  s.decisions.push({ ...decision, visit_id: visit.id });
  s.visits.push(visit);
  // The visit gets its own copy, so changing its answers leaves another visit from the same check alone.
  if (check) s.checks.push({ ...check, id: newId(), visit_id: visit.id });
  grantConsent(s, "booking", clinic, visit.id);
  if (clinic.collect_at === "booking")
    s.payments.push({
      id: newId(), pet_id: pet.id, clinic_id: clinic.id, visit_id: visit.id, estimate_id: null, kind: "charge", description: service.name, amount_cents: service.price_cents,
      currency: service.currency, status: "unpaid", receipt_url: null, created_at: now(),
    });
  log(s, "visit.hold", "visits", visit.id, null, { starts_at, service_id: service.id });
  return ok({ visit_id: visit.id, hold_expires_at });
}

/** Going back from the payment step. The visit was never booked, so only the audit log keeps it. */
export function releaseHold(s: OwnerStore, visitId: string): Result {
  const visit = byId(s.visits, visitId);
  if (!visit || visit.status !== "pending_payment") return missing();
  const other = (row: { visit_id?: string | null }) => row.visit_id !== visitId;
  s.visits = s.visits.filter((v) => v !== visit);
  s.decisions = s.decisions.filter(other);
  s.payments = s.payments.filter(other);
  s.checks = s.checks.filter(other);
  s.settings.consents = s.settings.consents.filter(other);
  s.threads.filter((t) => t.visit_id === visitId).forEach((t) => (t.visit_id = null));
  log(s, "visit.release", "visits", visitId, { status: visit.status, starts_at: visit.starts_at }, null);
  return ok();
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
    notify(s, { kind: "receipt", payload: { name: owed.description }, href: "/app/payments" });
    log(s, "payment.pay", "payments", owed.id, { status: "failed" }, { status: "paid" });
    return ok();
  }
  if (visit.status === "expired") return fail("hold_over");
  if (visit.status !== "pending_payment" || byId(s.pets, visit.pet_id)?.deceased_at) return missing();
  if (clinic.status !== "active") return fail("clinic_closed");
  Object.assign(visit, { status: "booked", hold_expires_at: null });
  const open = s.payments.find((p) => p.visit_id === visitId && p.status === "unpaid");
  s.payments = s.payments.filter((p) => p !== open);
  if (clinic.collect_at === "after_visit") {
    if (!s.cards.some((c) => c.clinic_id === clinic.id)) s.cards.push({ id: newId(), clinic_id: clinic.id, brand: "Visa", last4: "4242" });
  } else {
    visit.receipt_url = `https://example.com/receipt/${visit.id}`;
    s.payments.push({
      id: newId(), pet_id: visit.pet_id, clinic_id: clinic.id, visit_id: visitId, estimate_id: null, kind: "charge", description: visit.service_name, amount_cents: visit.price_cents,
      currency: visit.currency, status: "paid", receipt_url: visit.receipt_url, created_at: now(),
    });
    notify(s, { kind: "receipt", payload: { name: visit.service_name }, href: "/app/payments" });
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
  const pet = byId(s.pets, visit?.pet_id ?? null);
  if (!visit || !clinic || !pet || pet.deceased_at) return missing();
  if (!canChange(visit, clinic.cancel_cutoff_hours, Date.now())) return fail("too_late");
  if (clinic.status !== "active") return fail("clinic_closed");
  const length = Date.parse(visit.ends_at) - Date.parse(visit.starts_at);
  const starts_at = new Date(startsAt).toISOString();
  if (!openSlots(s, clinic, length / MINUTE, visit.vet_id).some((slot) => slot.starts_at === starts_at)) return fail("slot_taken");
  if (visit.mode === "video" && rulesFor(s, pet, clinic.id, starts_at, visit.vet_id).mode === "IN_PERSON_REQUIRED") return fail("needs_exam");
  log(s, "visit.reschedule", "visits", visitId, { starts_at: visit.starts_at }, { starts_at });
  Object.assign(visit, { starts_at, ends_at: new Date(Date.parse(starts_at) + length).toISOString() });
  return ok();
}

// shortcut: null means there is no video room yet, mint a Daily meeting token here once lib/daily exists
export const getJoinToken = (): Result<{ url: string; token: string } | null> => ok(null);

export function rateVisit(s: OwnerStore, visitId: string, stars: number, comment: string): Result {
  const visit = byId(s.visits, visitId);
  if (visit?.status !== "completed") return missing();
  log(s, "visit.rate", "visits", visitId, visit.rating, { stars, comment });
  visit.rating = { stars, comment };
  return ok();
}

// Estimates

// shortcut: records the deposit as paid without a charge, let the Stripe webhook write both changes once lib/stripe exists
export function acceptEstimate(s: OwnerStore, estimateId: string): Result {
  const e = byId(s.estimates, estimateId);
  if (!e || e.status !== "sent" || byId(s.pets, e.pet_id)?.deceased_at) return missing();
  if (byId(s.clinics, e.clinic_id)?.status !== "active") return fail("clinic_closed");
  e.status = "accepted";
  s.payments.push({
    id: newId(), pet_id: e.pet_id, clinic_id: e.clinic_id, visit_id: null, estimate_id: e.id, kind: "deposit", description: e.items[0]?.label ?? "", amount_cents: e.deposit_cents,
    currency: e.currency, status: "paid", receipt_url: `https://example.com/receipt/${e.id}`, created_at: now(),
  });
  notify(s, { kind: "receipt", payload: { name: e.items[0]?.label ?? "" }, href: "/app/payments" });
  log(s, "estimate.accept", "estimates", e.id, { status: "sent" }, { status: "accepted" });
  return ok();
}

export function declineEstimate(s: OwnerStore, estimateId: string, reason: NonNullable<T.Estimate["declined_reason"]>): Result {
  const e = byId(s.estimates, estimateId);
  if (!e || e.status !== "sent") return missing();
  Object.assign(e, { status: "declined", declined_reason: reason });
  log(s, "estimate.decline", "estimates", e.id, { status: "sent" }, { status: "declined", declined_reason: reason });
  return ok();
}

// Messages

/** A conversation belongs to one visit or one estimate, or else to a topic. */
export function openThread(s: OwnerStore, petId: string, clinicId: string, topic: string, visitId: string | null, estimateId: string | null): Result<{ id: string }> {
  if (!byId(s.pets, petId) || !byId(s.clinics, clinicId)) return missing();
  const about = visitId ? byId(s.visits, visitId) : byId(s.estimates, estimateId);
  if ((visitId || estimateId) && (about?.pet_id !== petId || about.clinic_id !== clinicId)) return missing();
  const existing = s.threads.find((t) => t.pet_id === petId && t.clinic_id === clinicId && t.visit_id === visitId && t.estimate_id === estimateId && (visitId || estimateId || t.topic === topic));
  if (existing) return ok({ id: existing.id });
  const thread: T.Thread = { id: newId(), clinic_id: clinicId, pet_id: petId, visit_id: visitId, estimate_id: estimateId, topic, messages: [] };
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

export function snoozeReminder(s: OwnerStore, reminderId: string, on: boolean): Result {
  const reminder = byId(s.reminders, reminderId);
  if (!reminder) return missing();
  reminder.snoozed_until = on ? new Date(Date.now() + 7 * DAY).toISOString() : null;
  return ok();
}

/** For care given elsewhere. A visit booked from the reminder completes it by itself. */
export function completeReminder(s: OwnerStore, reminderId: string, done: boolean): Result {
  const reminder = byId(s.reminders, reminderId);
  if (!reminder) return missing();
  const status = done ? "done" : "due";
  log(s, "reminder.update", "reminders", reminderId, { status: reminder.status }, { status });
  reminder.status = status;
  byId(s.visits, reminder.visit_id)?.plan.filter((i) => i.kind === "next_check").forEach((i) => (i.done = done));
  return ok();
}

/** Marks one notification as read, or all of them when no id is given. */
export function markNotificationsRead(s: OwnerStore, id: string | null): Result {
  s.notifications.filter((n) => !id || n.id === id).forEach((n) => (n.read_at ??= now()));
  return ok();
}

/** Opening a page reads the notifications that link to it. */
export function readNotices(s: OwnerStore, href: string): Result {
  s.notifications.filter((n) => n.href === href).forEach((n) => (n.read_at ??= now()));
  return ok();
}

// Household

export function renameHousehold(s: OwnerStore, { household_name }: Input<"householdSchema">): Result {
  log(s, "household.rename", "households", s.viewer.profile.email, { name: s.viewer.household_name }, { name: household_name });
  s.viewer.household_name = household_name;
  return ok();
}

/** When access ends. The last day counts in full, in the owner's own time zone. */
function accessEnd(s: OwnerStore, input: Input<"accessSchema">): Result<string | null> {
  if (input.role !== "sitter") return ok(null);
  const until = zonedTime(input.expires_at, 23, 59, s.viewer.profile.timezone);
  return until >= Date.now() ? ok(new Date(until).toISOString()) : fail("day_over"); // written this way so a broken date is refused too
}

// shortcut: no email is sent, send the invite with Resend here and in resendInvite once lib/email exists
export function inviteMember(s: OwnerStore, input: Input<"inviteSchema">): Result {
  const known = s.members.find((m) => m.email === input.email);
  if (known) return fail(known.pending ? "already_invited" : "already_member");
  const until = accessEnd(s, input);
  if (!until.ok) return until;
  const member: T.Member = { id: newId(), name: input.email, email: input.email, role: input.role, pending: true, invited_at: now(), is_you: false, expires_at: until.data };
  s.members.push(member);
  log(s, "household_member.invite", "household_members", member.id, null, { role: member.role, expires_at: member.expires_at });
  return ok();
}

export function resendInvite(s: OwnerStore, memberId: string): Result {
  const member = byId(s.members, memberId);
  if (!member?.pending) return missing();
  const invited_at = now();
  log(s, "household_member.resend_invite", "household_members", memberId, { invited_at: member.invited_at }, { invited_at });
  member.invited_at = invited_at;
  return ok();
}

export function updateMember(s: OwnerStore, memberId: string, input: Input<"accessSchema">): Result {
  const member = byId(s.members, memberId);
  if (!member) return missing();
  if (member.role === "owner" || member.is_you) return fail("not_allowed");
  const until = accessEnd(s, input);
  if (!until.ok) return until;
  const after = { role: input.role, expires_at: until.data };
  log(s, "household_member.update", "household_members", memberId, { role: member.role, expires_at: member.expires_at }, after);
  Object.assign(member, after);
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
// shortcut: that message is not sent, here or in resendEmailChange, use Supabase's email change once sign-in exists
export function updateProfile(s: OwnerStore, { email, ...rest }: Input<"profileSchema">, avatar_path: string | null): Result<{ confirm_email: boolean }> {
  const { profile } = s.viewer;
  log(s, "profile.update", "profiles", profile.email, { ...profile }, rest);
  const old = profile.timezone;
  Object.assign(profile, rest, { avatar_path });
  // These are days, kept as a moment. In the new time zone they must stay the same day.
  const move = (at: string, hour: number, minute: number) => new Date(zonedTime(dayKey(at, old), hour, minute, profile.timezone)).toISOString();
  if (old !== profile.timezone) {
    s.members.forEach((m) => (m.expires_at &&= move(m.expires_at, 23, 59)));
    s.pets.forEach((p) => (p.deceased_at &&= move(p.deceased_at, 12, 0)));
  }
  s.members.filter((m) => m.is_you).forEach((m) => (m.name = rest.full_name));
  const confirm_email = email !== profile.email;
  // The current address in the form does not cancel a change that is still waiting.
  if (confirm_email) setPendingEmail(s, email);
  return ok({ confirm_email });
}

function setPendingEmail(s: OwnerStore, pending_email: string | null) {
  log(s, "account.email_change", "profiles", s.viewer.profile.email, { pending_email: s.settings.pending_email }, { pending_email });
  s.settings.pending_email = pending_email;
}

export const resendEmailChange = (s: OwnerStore): Result => (s.settings.pending_email ? ok() : missing());

export function cancelEmailChange(s: OwnerStore): Result {
  setPendingEmail(s, null);
  return ok();
}

export function savePreferences(s: OwnerStore, notifyBy: T.NotifyMatrix): Result {
  s.settings.notify = notifyBy;
  return ok();
}

/** After a tap on "Notify me": the browser said yes, so the choice in Settings has to say yes too. */
export const turnOnVisitAlerts = (s: OwnerStore): Result =>
  savePreferences(s, { ...s.settings.notify, visits: { ...s.settings.notify.visits, push: true } });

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

// shortcut: only clears the list, end the real sessions once sign-in exists. The page signs this browser out.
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
export function exportMyData({ viewer, members, pets, records, items, reminders, visits, estimates, payments, threads, links, settings, checks, notifications, cards, clinics, linked, invites }: OwnerStore): Result<{ json: string }> {
  // Other rows name a clinic only by its id, so every clinic they use is listed with its name.
  const used = new Set([...linked, ...[visits, estimates, payments, threads, cards].flatMap((rows) => rows.map((r) => r.clinic_id))]);
  return ok({
    json: JSON.stringify({
      profile: { ...viewer.profile, pending_email: settings.pending_email }, household: { name: viewer.household_name, members }, pets, records, items, reminders, visits, estimates, payments, messages: threads, share_links: links, consents: settings.consents,
      symptom_checks: checks, clinics: clinics.filter((c) => used.has(c.id)).map(({ id, name }) => ({ id, name, linked: linked.includes(id) })), clinic_invites: invites,
      notification_choices: settings.notify, notifications, saved_cards: cards,
    }, null, 2),
  });
}

// shortcut: the account closes but is never erased, erase it after 30 days once sign-in and the nightly job exist
export function deleteAccount(s: OwnerStore): Result {
  // Pets and links belong to the household, so they keep working when a co-owner leaves.
  if (s.viewer.role === "owner") s.links.filter((l) => !l.revoked_at && Date.parse(l.expires_at) > Date.now()).forEach((l) => revokeShareLink(s, l.id));
  s.settings.deletion_requested_at ??= now();
  log(s, "account.delete", "profiles", s.viewer.profile.email, null, { deletion_requested_at: s.settings.deletion_requested_at });
  return ok();
}

export function keepAccount(s: OwnerStore): Result {
  log(s, "account.keep", "profiles", s.viewer.profile.email, { deletion_requested_at: s.settings.deletion_requested_at }, { deletion_requested_at: null });
  s.settings.deletion_requested_at = null;
  return ok();
}
