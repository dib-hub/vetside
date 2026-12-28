import { expect, test } from "vitest";
import { mayOpen } from "@/lib/auth/roles";
import {
  getClinic,
  getFollowUps,
  getNotifications,
  getPatientRecord,
  getPatients,
  getProtocols,
  getReferrals,
  getReminders,
  getServices,
  getStaffMembers,
  getTemplates,
  getThreads,
  getVisits,
} from "./data";
import { isOpenAt, threadsFor, unreadCount } from "./messages";
import { NOTIFICATION_RULES } from "./notifications";
import {
  type Audience,
  keptCount,
  previewEnd,
  reminderPets,
  type ReminderPet,
  reminderQueue,
  sendsBetween,
} from "./reminders";
import { protocolFormSchema } from "./setup-schemas";

const pet: ReminderPet = {
  id: "p1",
  name: "Fern",
  species: "dog",
  bornOn: "2026-08-31",
  ownerName: "Ada Moss",
  timeZone: "America/Los_Angeles",
  vaccines: [],
  visits: [],
};
const audience: Audience = {
  species: ["dog"],
  minAgeMonths: null,
  maxAgeMonths: null,
  trigger: { kind: "at_age", months: 6 },
  countsFrom: null,
};
const from = "2027-02-01T18:00:00.000Z";
const until = "2027-03-03T18:00:00.000Z";
const dates = (changes: Partial<Audience>, petChanges: Partial<ReminderPet> = {}) =>
  sendsBetween({ ...audience, ...changes }, [{ ...pet, ...petChanges }], from, until).map(({ dueAt }) => dueAt);

test("a reminder at an age goes out at 9 AM for the owner, on the last day of a shorter month", () => {
  expect(dates({})).toEqual(["2027-02-28T17:00:00.000Z"]);
  expect(dates({}, { timeZone: "Europe/London" })).toEqual(["2027-02-28T09:00:00.000Z"]);
  expect(dates({}, { bornOn: null })).toEqual([]);
});

test("a reminder after a vaccine counts from the newest dose", () => {
  const trigger = { kind: "after_vaccine", vaccine: "Rabies, 1 year", days: 30 } as const;
  const dose = (date: string, name = "Rabies, 1 year") => ({ date, name });
  expect(dates({ trigger }, { vaccines: [dose("2027-01-10")] })).toEqual(["2027-02-09T17:00:00.000Z"]);
  expect(dates({ trigger }, { vaccines: [dose("2027-01-10"), dose("2027-02-05")] })).toEqual([]);
  expect(dates({ trigger }, { vaccines: [dose("2027-01-10", "Rabies, 3 years")] })).toEqual([]);
});

test("a repeated reminder counts from its first approval and comes back within the period", () => {
  const trigger = { kind: "every_days", days: 14 } as const;
  expect(dates({ trigger })).toEqual(["2027-02-15T17:00:00.000Z", "2027-03-01T17:00:00.000Z"]);
  expect(dates({ trigger, countsFrom: "2027-01-20T18:00:00Z" })).toEqual(["2027-02-03T17:00:00.000Z", "2027-02-17T17:00:00.000Z", "2027-03-03T17:00:00.000Z"]);
  // One that has run for years keeps its rhythm: this one began exactly 78 fortnights before the one above.
  expect(dates({ trigger, countsFrom: "2024-01-24T18:00:00Z" })).toEqual(["2027-02-03T17:00:00.000Z", "2027-02-17T17:00:00.000Z", "2027-03-03T17:00:00.000Z"]);
  const saved = { trigger, countsFrom: "2027-01-20T18:00:00Z" };
  expect(keptCount(saved, { kind: "every_days", days: 14 })).toBe(saved.countsFrom);
  expect(keptCount(saved, { kind: "every_days", days: 15 })).toBeNull();
  expect(keptCount(undefined, trigger)).toBeNull();
});

test("only the right species and age get a reminder", () => {
  expect(dates({ species: ["cat"] })).toEqual([]);
  // Born on the 31st, the pet is 6 months old on the last day of February.
  expect(dates({ minAgeMonths: 6, maxAgeMonths: 6 })).toHaveLength(1);
  expect(dates({ maxAgeMonths: 5 })).toEqual([]);
  expect(dates({ trigger: { kind: "every_days", days: 20 }, maxAgeMonths: 12 }, { bornOn: null })).toEqual([]);
});

test("the protocol form checks the fields of its trigger and turns them into numbers", () => {
  const form = {
    name: "Checkup",
    species: ["dog"],
    minAgeMonths: "",
    maxAgeMonths: "12",
    trigger: { kind: "at_age", months: "6" },
    channels: ["email"],
    templateId: "50000000-0000-4000-8000-000000000004",
  };
  expect(protocolFormSchema.parse(form)).toMatchObject({ minAgeMonths: null, maxAgeMonths: 12, trigger: { kind: "at_age", months: 6 } });
  const problems = (changes: object) =>
    protocolFormSchema.safeParse({ ...form, ...changes }).error?.issues.map(({ path }) => path.join("."));
  expect(problems({ minAgeMonths: "24" })).toEqual(["maxAgeMonths"]);
  expect(problems({ species: [], channels: [] })).toEqual(["species", "channels"]);
  expect(problems({ trigger: { kind: "after_vaccine", vaccine: "", days: "0" } })).toEqual(["trigger.vaccine", "trigger.days"]);
});

test("the clinic is open while one of its locations is", async () => {
  const clinic = await getClinic();
  const isOpen = (at: string) => isOpenAt(clinic, at);
  expect(isOpen(clinic.now)).toBe(true);
  expect(isOpen("2027-01-15T01:59:00Z")).toBe(true);
  expect(isOpen("2027-01-15T02:00:00Z")).toBe(false);
  // Saturday morning, when only one location is open, and Sunday.
  expect(isOpen("2027-01-16T18:00:00Z")).toBe(true);
  expect(isOpen("2027-01-17T18:00:00Z")).toBe(false);
});

test("the inbox agrees with the rest of the clinic's data", async () => {
  const [clinic, threads, patients, visits, followUps, staff] = await Promise.all([
    getClinic(),
    getThreads(),
    getPatients(),
    getVisits(),
    getFollowUps(),
    getStaffMembers(),
  ]);
  expect(unreadCount(threads)).toBe(5);
  expect(new Set(threads.flatMap(({ id, messages }) => [id, ...messages.map((message) => message.id)])).size).toBe(
    threads.length + threads.flatMap(({ messages }) => messages).length,
  );
  const isStaff = (id: string | null) => staff.some((member) => member.id === id);
  for (const { patientId, petName, ownerName, visitId, followUpId, assigneeId, messages } of threads) {
    const patient = patients.find(({ id }) => id === patientId);
    expect(patient).toMatchObject({ name: petName, owner: { fullName: ownerName } });
    if (visitId) expect(visits.find(({ id }) => id === visitId)?.patientId).toBe(patientId);
    if (followUpId) expect(followUps.find(({ id }) => id === followUpId)?.patientId).toBe(patientId);
    if (assigneeId) expect(isStaff(assigneeId)).toBe(true);
    expect(messages.map(({ sentAt }) => sentAt)).toEqual(messages.map(({ sentAt }) => sentAt).sort());
    messages.forEach(({ from, staffId, sentAt, photos }, index) => {
      expect(sentAt <= clinic.now && photos.length <= 5).toBe(true);
      expect(isStaff(staffId)).toBe(from === "staff");
      if (from === "auto_reply") expect(isOpenAt(clinic, sentAt)).toBe(false);
      // The first message of a closed period gets the automatic reply, so every such message has one near it.
      if (from === "owner" && !isOpenAt(clinic, sentAt)) {
        expect([messages[index - 1]?.from, messages[index + 1]?.from]).toContain("auto_reply");
      }
    });
  }
  const mine = threadsFor(threads, "mine", "20000000-0000-4000-8000-000000000004");
  expect(mine.map(({ petName }) => petName)).toEqual(["Moose", "Ziggy"]);
  expect(threadsFor(threads, "unassigned", "").map(({ petName }) => petName)).toEqual(["Saffron", "Pascal"]);
  expect(threadsFor(threads, "unread", "").map(({ petName }) => petName)).toEqual(["Hazel", "Moose", "Saffron", "Ziggy"]);
});

test("the protocols and reminders agree with the rest of the clinic's data", async () => {
  const [clinic, protocols, reminders, patients, visits, services, templates, staff] = await Promise.all([
    getClinic(),
    getProtocols(),
    getReminders(),
    getPatients(),
    getVisits(),
    getServices(),
    getTemplates(),
    getStaffMembers(),
  ]);
  const records = (await Promise.all(patients.map(({ id }) => getPatientRecord(id)))).flat();
  const pets = reminderPets(patients, records, visits, clinic.timezone);
  const nameOf = (id: string) => pets.find((item) => item.id === id)?.name;

  // Bruno has died, and the owner of Whiskers no longer shares.
  expect(pets.map(({ name }) => name)).not.toContain("Bruno");
  expect(pets.map(({ name }) => name)).not.toContain("Whiskers");

  for (const { status, trigger, templateId, approvedById, approvedAt } of protocols) {
    expect(templates.find(({ id }) => id === templateId)?.kind).toBe("reminder");
    expect(approvedAt === null).toBe(status === "draft");
    if (approvedById) expect(staff.find(({ id }) => id === approvedById)?.role).toBe("vet");
    if (trigger.kind === "after_visit") expect(services.some(({ id }) => id === trigger.serviceId)).toBe(true);
    if (trigger.kind === "after_vaccine") expect(records.some(({ name }) => name === trigger.vaccine)).toBe(true);
  }
  for (const { protocolId, patientId, dueAt, status, skippedById } of reminders) {
    const protocol = protocols.find(({ id }) => id === protocolId);
    if (!protocol) throw new Error("A reminder names a protocol that does not exist");
    const sends = sendsBetween(protocol, pets, "2026-08-04T00:00:00.000Z", previewEnd(clinic.now));
    expect(sends.some((send) => send.patientId === patientId && send.dueAt === dueAt)).toBe(true);
    expect(dueAt > clinic.now).toBe(status !== "sent");
    expect(skippedById !== null).toBe(status === "skipped");
  }

  const queue = reminderQueue(protocols, pets, reminders, clinic.now);
  const sentTo = (name: string) =>
    queue.filter(({ protocolId }) => protocols.find(({ id }) => id === protocolId)?.name === name).map(({ patientId }) => nameOf(patientId));
  expect(sentTo("Rabies booster, 1 year")).toEqual(["Olive"]);
  expect(sentTo("Recheck after a sick visit")).toEqual(["Olive", "Tank", "Gus", "Mochi", "Pepper", "Clover", "Hazel"]);
  // Moose was skipped. Willow lives in Arizona, where it is 9 AM an hour earlier.
  expect(sentTo("Senior checkup")).toEqual(["Willow", "Gus", "Hazel", "Juniper", "Olive", "Pearl", "Pepper"]);
  expect(sentTo("Flea and tick refill for cats")).toEqual([]);
});

test("every notification leads to something that exists and that its reader may open", async () => {
  const [staff, threads, visits, followUps, referrals, protocols, patients] = await Promise.all([
    getStaffMembers(),
    getThreads(),
    getVisits(),
    getFollowUps(),
    getReferrals(),
    getProtocols(),
    getPatients(),
  ]);
  const petOf = (list: { id: string; patientId: string | null }[], id: string | null) =>
    patients.find((patient) => patient.id === list.find((item) => item.id === id)?.patientId)?.name;
  for (const { id, role } of staff) {
    for (const { kind, itemId, subject, at, readAt } of await getNotifications(id)) {
      expect(mayOpen(role, NOTIFICATION_RULES[kind].capability)).toBe(true);
      if (readAt) expect(readAt >= at).toBe(true);
      if (kind === "message") {
        const thread = threads.find((item) => item.id === itemId);
        expect(thread).toMatchObject({ petName: subject });
        expect(thread?.messages.some(({ from, sentAt }) => from === "owner" && sentAt === at)).toBe(true);
      }
      if (kind === "intake_ready") expect(visits.find((visit) => visit.id === itemId)?.intakeStatus).toBe("summary_ready");
      if (kind === "visit_cancelled") expect(visits.find((visit) => visit.id === itemId)?.status).toBe("cancelled");
      if (kind === "intake_ready" || kind === "visit_cancelled") expect(petOf(visits, itemId)).toBe(subject);
      if (kind === "follow_up_due") expect(petOf(followUps, itemId)).toBe(subject);
      if (kind === "referral_update") expect(petOf(referrals, itemId)).toBe(subject);
      if (kind === "protocol_waiting") expect(protocols.find((item) => item.id === itemId)).toMatchObject({ name: subject, status: "draft" });
    }
  }
});
