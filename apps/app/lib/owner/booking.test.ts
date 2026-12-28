import { describe, expect, test, vi } from "vitest";
import { canAnswer, DAY, dayKey, MINUTE } from "@repo/core/owner/logic";
import { CLINIC, ESTIMATE, PET, sampleId, VISIT } from "@/lib/sample-ids";

const demo = vi.hoisted(() => ({ cookie: "" }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: demo.cookie }) }) }));

import * as queries from "./queries";
import { openOwnerStore, openSlots, redFlags } from "./sample";
import * as owner from "./service";

const BORDETELLA = sampleId(107);
const DENTAL = sampleId(203);
let run = 0;
const store = async (scenario = "full") => {
  demo.cookie = `${scenario}~unit-${++run}`;
  return openOwnerStore();
};
type Store = Awaited<ReturnType<typeof store>>;

/** Books the first free clinic exam, up to the payment step. */
function hold(s: Store, clinicId = CLINIC.harbor, more: { check_id?: string; reminder_id?: string } = {}) {
  const clinic = s.clinics.find((c) => c.id === clinicId);
  const service = clinic?.services.find((x) => x.mode === "in_person");
  if (!clinic || !service) throw new Error("no such clinic");
  const [slot] = openSlots(s, clinic, service.duration_min, null);
  const result = owner.createBooking(s, { pet_id: PET.olive, clinic_id: clinic.id, service_id: service.id, vet_id: slot.vet_id, starts_at: slot.starts_at, check_id: null, reminder_id: null, reason: "Test", agreed: true, ...more });
  if (!result.ok) throw new Error(result.error);
  const visit = s.visits.find((v) => v.id === result.data.visit_id);
  if (!visit) throw new Error("no visit");
  return visit;
}
const answers = { pet_id: PET.juniper, visit_id: VISIT.nextWeek, problem: "teeth", details: "Drools", since: "week", eating: "less", energy: "less", vomiting_count: "one_two", attachments: [{ name: "a.jpg", preview: "data:image/jpeg;base64,AA" }] } as const;
const signs = (s: Store, species: "dog" | "cat") => redFlags(s, species).map((f) => f.id);
const olive = async () => (await queries.getPets()).find((p) => p.id === PET.olive)?.status;
const reminder = async (id: string) => (await queries.getReminders()).find((r) => r.id === id);

describe("a held time", () => {
  test("shows as unpaid only at a clinic that charges at booking", async () => {
    const s = await store();
    const [harbor, saguaro] = [hold(s), hold(s, CLINIC.saguaro)];
    expect(s.payments.filter((p) => p.status === "unpaid").map((p) => p.visit_id)).toEqual([harbor.id]);
    expect(saguaro.status).toBe("pending_payment");
    expect(s.settings.consents.filter((c) => c.kind === "booking" && c.visit_id === harbor.id)).toHaveLength(1);
  });

  test("expires, frees the slot, asks for no money and can't be paid", async () => {
    const s = await store();
    const visit = hold(s);
    const free = () => openSlots(s, s.clinics[0], 30, visit.vet_id).some((x) => x.starts_at === visit.starts_at);
    expect(free()).toBe(false);
    visit.hold_expires_at = new Date(Date.now() - 1).toISOString();
    await openOwnerStore();
    expect(visit.status).toBe("expired");
    expect(free()).toBe(true);
    expect(s.payments.some((p) => p.visit_id === visit.id)).toBe(false);
    expect(owner.samplePayVisit(s, visit.id)).toEqual({ ok: false, error: "hold_over" });
    expect(s.audit.at(-1)).toMatchObject({ actor: "system", action: "visit.expire" });
  });

  test("leaves nothing behind when the owner goes back, and a booked visit can't be released", async () => {
    const s = await store();
    const count = () => [s.visits, s.payments, s.checks, s.decisions, s.settings.consents].map((x) => x.length);
    const before = count();
    const visit = hold(s, CLINIC.harbor, { check_id: s.checks[0].id });
    expect(count()).toEqual(before.map((n) => n + 1));
    expect(owner.releaseHold(s, visit.id).ok).toBe(true);
    expect(count()).toEqual(before);
    expect(s.audit.at(-1)?.action).toBe("visit.release");
    expect(owner.releaseHold(s, VISIT.nextWeek).ok).toBe(false);
  });

  test("a clinic that charges later keeps one card", async () => {
    const s = await store();
    for (let i = 0; i < 2; i++) owner.samplePayVisit(s, hold(s, CLINIC.saguaro).id);
    expect(s.cards.filter((c) => c.clinic_id === CLINIC.saguaro)).toHaveLength(1);
  });
});

describe("answers for a visit", () => {
  test("are kept in full, changed in place, and clear what the clinic asked", async () => {
    const s = await store("owes");
    expect((await queries.getAnswers(VISIT.nextWeek))?.question).toBeTruthy();
    expect(owner.submitCheckIn(s, { ...answers, attachments: [...answers.attachments] }, signs(s, "cat")).ok).toBe(true);
    expect(await queries.getAnswers(VISIT.nextWeek)).toMatchObject({ ...answers, question: null });
    expect(s.checks.filter((c) => c.visit_id === VISIT.nextWeek)).toHaveLength(1);
    expect(JSON.stringify(s.audit)).not.toContain("data:image");
  });

  test("are refused for another pet, a cancelled visit, a visit that has started and a pet that has died", async () => {
    const s = await store();
    const send = (change: object) => owner.submitCheckIn(s, { ...answers, attachments: [], ...change }, [...signs(s, "cat"), ...signs(s, "dog")]).ok;
    expect(send({ pet_id: PET.olive })).toBe(false);
    expect(send({ visit_id: VISIT.cancelled })).toBe(false);
    const visit = s.visits.find((v) => v.id === VISIT.nextWeek);
    expect(visit && canAnswer(visit, Date.parse(visit.starts_at) + MINUTE)).toBe(false);
    expect(owner.markPassedAway(s, PET.juniper, new Date(Date.now() - DAY).toISOString().slice(0, 10)).ok).toBe(true);
    expect(send({})).toBe(false);
  });

  test("a booking gets its own copy of the check it started from", async () => {
    const s = await store();
    const result = owner.submitCheckIn(s, { ...answers, pet_id: PET.olive, visit_id: null, attachments: [...answers.attachments] }, signs(s, "dog"));
    if (!result.ok) throw new Error(result.error);
    const visit = hold(s, CLINIC.harbor, { check_id: result.data.check_id });
    expect(await queries.getAnswers(visit.id)).toMatchObject({ details: "Drools", attachments: answers.attachments });
  });

  test("open a new conversation with the photos when the owner writes to the clinic", async () => {
    const s = await store();
    const send = () => owner.messageAboutCheck(s, s.checks[0].id, "Symptom check", (c) => c.details);
    const [first, second] = [send(), send()];
    expect(first.ok && second.ok && first.data.id !== second.data.id).toBe(true);
    expect(s.threads[0].messages[0]).toMatchObject({ from: "owner", body: s.checks[0].details, photos: [s.checks[0].attachments[0].preview] });
  });
});

describe("a reminder", () => {
  test("follows the visit booked from it", async () => {
    const s = await store();
    const visit = hold(s, CLINIC.harbor, { reminder_id: BORDETELLA });
    expect(await reminder(BORDETELLA)).toMatchObject({ status: "due", booking: null }); // not paid yet
    owner.samplePayVisit(s, visit.id);
    expect(await reminder(BORDETELLA)).toMatchObject({ status: "due", booking: { id: visit.id } });
    expect(await olive()).toBe("overdue"); // booking does not give the vaccine
    visit.status = "cancelled";
    expect(await reminder(BORDETELLA)).toMatchObject({ status: "due", booking: null });
    visit.status = "completed";
    expect(await reminder(BORDETELLA)).toMatchObject({ status: "done" });
    expect(await olive()).toBe("due_soon"); // the dental check
  });

  test("can be marked as done and opened again, and only belongs to its own pet", async () => {
    const s = await store();
    owner.completeReminder(s, BORDETELLA, true);
    expect(await olive()).toBe("due_soon");
    owner.completeReminder(s, BORDETELLA, false);
    expect(await olive()).toBe("overdue");
    expect(s.audit.at(-1)).toMatchObject({ action: "reminder.update", before: { status: "done" }, after: { status: "due" } });
    expect(hold(s, CLINIC.harbor, { reminder_id: sampleId(108) }).reminder_id).toBeNull();
  });

  test("a snooze can be taken back", async () => {
    const s = await store();
    owner.snoozeReminder(s, BORDETELLA, true);
    expect((await reminder(BORDETELLA))?.snoozed_until).toBeTruthy();
    owner.snoozeReminder(s, BORDETELLA, false);
    expect((await reminder(BORDETELLA))?.snoozed_until).toBeNull();
  });

  test("of a plan falls on the day the vet wrote down", async () => {
    await store();
    const visit = await queries.getVisit(VISIT.completed);
    const due = (await reminder(DENTAL))?.due_at ?? "";
    expect(new Date(due).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" })).toBe(visit?.summary?.next_check);
  });
});

describe("where two features meet", () => {
  test("a sign published during a check must be answered too", async () => {
    const s = await store();
    const send = (said: string[]) => owner.submitCheckIn(s, { ...answers, attachments: [] }, said);
    expect(send(signs(s, "cat").slice(1))).toEqual({ ok: false, error: "new_signs" });
    expect(send(signs(s, "cat")).ok).toBe(true);
  });

  test("the plan's next check and its reminder are one task", async () => {
    const s = await store();
    const item = s.visits.find((v) => v.id === VISIT.completed)?.plan.find((i) => i.kind === "next_check");
    if (!item) throw new Error("no next check");
    owner.setPlanItem(s, VISIT.completed, item.id, true);
    expect(await reminder(DENTAL)).toMatchObject({ status: "done" });
    owner.completeReminder(s, DENTAL, false);
    expect(item.done).toBe(false);
  });

  test("a clinic that is paused or no longer linked takes no booking and no deposit", async () => {
    const s = await store();
    const harbor = s.clinics.find((c) => c.id === CLINIC.harbor);
    if (!harbor) throw new Error("no clinic");
    harbor.status = "suspended";
    expect(owner.acceptEstimate(s, ESTIMATE)).toEqual({ ok: false, error: "clinic_closed" });
    harbor.status = "active";
    owner.unlinkClinic(s, CLINIC.harbor);
    expect(() => hold(s)).toThrow("not_found");
  });

  test("a new time zone keeps every saved day", async () => {
    const s = await store();
    const days = (tz: string) => [...s.members.map((m) => m.expires_at), ...s.pets.map((p) => p.deceased_at)].map((at) => at && dayKey(at, tz));
    const before = days("America/Los_Angeles");
    const { profile } = s.viewer;
    owner.updateProfile(s, { ...profile, subdivision: profile.subdivision ?? "", timezone: "Asia/Tokyo" }, null);
    expect(days("Asia/Tokyo")).toEqual(before);
  });

  test("a record cannot be dated after today where the owner lives", async () => {
    const s = await store();
    const weight = (days: number) => owner.addRecordItem(s, PET.olive, null, { kind: "weight", name: "Weight", value: "20", unit: "kg", dose: "", frequency: "", ended_on: "", date: dayKey(new Date(Date.now() + days * DAY).toISOString(), "America/Los_Angeles") });
    expect(weight(1)).toEqual({ ok: false, error: "invalid" });
    expect(weight(0).ok).toBe(true);
  });

  test("going back in onboarding corrects the first pet's weight", async () => {
    const s = await store("new");
    const pet = { name: "Otis", species: "dog" as const, breed: null, sex: "unknown" as const, neutered: null, dob: null, microchip: null };
    owner.saveFirstPet(s, { ...pet, weight_kg: 73 }, null);
    owner.saveFirstPet(s, { ...pet, weight_kg: 7.3 }, null);
    expect(s.items.map((i) => i.data.value)).toEqual(["7.3"]);
    owner.saveFirstPet(s, { ...pet, weight_kg: null }, null);
    expect(s.items).toEqual([]);
  });

  test("a conversation belongs to the pet and clinic of its visit", async () => {
    const s = await store();
    expect(owner.openThread(s, PET.olive, CLINIC.harbor, "Exam", VISIT.nextWeek, null).ok).toBe(false); // Juniper's visit
    expect(owner.openThread(s, PET.juniper, CLINIC.harbor, "Exam", VISIT.nextWeek, null).ok).toBe(true);
  });
});
