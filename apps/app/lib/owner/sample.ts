import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { STATUS, type RecordItemKind, type Species, type VisitMode } from "@repo/core";
import { DAY, dayKey, estimateExpired, MINUTE, zonedTime } from "@repo/core/owner/logic";
import type { Decision } from "@repo/core/rules/engine";
import { openAdminStore, type AdminStore } from "@/lib/admin/sample";
import { audit, type AuditRow } from "@/lib/audit";
import { CLINIC, ESTIMATE, OLD_ESTIMATE, PET, sampleId, THREAD, VISIT } from "@/lib/sample-ids";
import type * as T from "./types";

// shortcut: made-up data kept in memory until the server restarts, delete this file when supabase/ exists

type StoredRecord = T.RecordFile & { ready_at?: number };
export type OwnerStore = {
  viewer: Omit<T.Viewer, "unread" | "now" | "deletion_requested_at">;
  pets: T.Pet[];
  records: StoredRecord[];
  items: T.RecordItem[];
  reminders: T.Reminder[];
  clinics: T.Clinic[];
  linked: string[];
  invites: T.ClinicInvite[];
  visits: T.Visit[];
  estimates: T.Estimate[];
  payments: T.Payment[];
  cards: T.SavedCard[];
  threads: T.Thread[];
  notifications: T.Notification[];
  links: T.ShareLink[];
  checks: T.CheckIn[];
  decisions: (Decision & { visit_id: string })[];
  audit: AuditRow[];
  members: T.Member[];
  settings: T.AccountSettings;
} & Platform;
/** What platform admins decide. Always read from their own store, so a change there reaches owners at once. */
type Platform = Pick<AdminStore, "rules" | "redFlags" | "templates">;

const stores = ((globalThis as { __ownerDemo?: Map<string, OwnerStore> }).__ownerDemo ??= new Map());

/** One store per `demo` cookie: "full", "empty", "new", "no-clinic", "sitter", "sitter-ended", "co-owner" or "owes", plus an optional "~name" for tests. */
export async function openOwnerStore(): Promise<OwnerStore> {
  const key = (await cookies()).get("demo")?.value ?? "full";
  await io();
  const [scenario, name] = key.split("~");
  const store: OwnerStore = stores.get(key) ?? seed(scenario, name);
  stores.set(key, store);
  const { rules, redFlags, templates, clinics } = await openAdminStore();
  Object.assign(store, { rules, redFlags, templates } satisfies Platform);
  // The empty admin sample has no clinics, so a clinic it doesn't know keeps the status it has.
  store.clinics.forEach((c) => (c.status = clinics.find((x) => x.id === c.id)?.status ?? c.status));
  finishProcessing(store);
  expireHolds(store);
  expireEstimates(store);
  return store;
}

/** Where a notice about a file leads. It names the file, so the notice can be found again. */
export const recordLink = (record: { id: string; pet_id: string }) => `/app/pets/${record.pet_id}/records/new?file=${record.id}`;

/** Every sample upload opens this file. */
export const SAMPLE_FILE = "/sample-record.pdf";

export const newId = () => crypto.randomUUID();

const iso = (ms: number) => new Date(ms).toISOString();
const day = (ms: number) => iso(ms).slice(0, 10);

/** The row in Settings that decides whether a notification is shown. */
const NOTIFY_TYPE: Record<T.Notification["kind"], keyof T.NotifyMatrix> = {
  visit: "visits", visit_tomorrow: "visits", visit_soon: "visits", visit_summary: "visits", more_info: "visits", record_ready: "records", record_failed: "records", reminder: "reminders",
  message: "messages", estimate: "estimates", receipt: "payments", payment_failed: "payments",
};

/** Adds an in-app notification, unless the owner turned that type off. */
export function addNotification(store: OwnerStore, n: Pick<T.Notification, "kind" | "payload" | "href">) {
  if (!store.settings.notify[NOTIFY_TYPE[n.kind]].in_app) return;
  store.notifications.unshift({ ...n, id: newId(), created_at: iso(Date.now()), read_at: null });
}

/** Stands in for the holds job: a time that was not paid for within its 10 minutes is free again. */
function expireHolds(store: OwnerStore) {
  for (const visit of store.visits) {
    if (visit.status !== "pending_payment" || Date.parse(visit.hold_expires_at ?? visit.starts_at) > Date.now()) continue;
    visit.status = "expired";
    store.payments = store.payments.filter((p) => !(p.visit_id === visit.id && p.status === "unpaid"));
    audit(store.audit, { actor: "system", action: "visit.expire", entity: "visits", entity_id: visit.id, before: { status: "pending_payment" }, after: { status: "expired" } });
  }
}

/** Stands in for the AI queue: a file is "read" three seconds after upload. Names containing "blurry" fail. */
function finishProcessing(store: OwnerStore) {
  for (const record of store.records) {
    if (record.status !== "processing" || !record.ready_at || record.ready_at > Date.now()) continue;
    const failed = record.file_name.includes("blurry");
    record.status = failed ? "failed" : "review";
    if (!failed) store.items.push(...readItems(record.pet_id, record.id, Date.now()));
    addNotification(store, { kind: failed ? "record_failed" : "record_ready", payload: { name: record.file_name }, href: recordLink(record) });
  }
}

/** A plain block, because the samples have no real photo. */
const SAMPLE_PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAASABIAAD/wAARCAAwAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9sAQwAPDw8PDw8aDw8aJBoaGiQxJCQkJDE+MTExMTE+Sz4+Pj4+PktLS0tLS0tLWlpaWlpaaWlpaWl2dnZ2dnZ2dnZ2/9sAQwESExMeHB40HBw0e1RFVHt7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7e3t7/90ABAAE/9oADAMBAAIRAxEAPwDp80ZqLNGayLJc0ZqLNGaAJc0ZqLNGaAJc0ZqLNGaAP//Q3s0ZqPNGayLJM0ZqPNGaAJM0ZqPNGaAJM0ZqPNGaAP/R1s0ZqLNGayLJc0ZqLNGaAJc0ZqLNGaAJc0ZqLNGaAP/Z";

/** Stands in for the nightly job. */
function expireEstimates(store: OwnerStore) {
  for (const e of store.estimates) {
    if (e.status !== "sent" || !estimateExpired(e.created_at, Date.now(), store.viewer.profile.timezone)) continue;
    e.status = "expired";
    audit(store.audit, { actor: "system", action: "estimate.expire", entity: "estimates", entity_id: e.id, before: { status: "sent" }, after: { status: "expired" } });
  }
}

const readItems = (pet_id: string, record_id: string, now: number): T.RecordItem[] => {
  const item = (kind: RecordItemKind, data: T.RecordItem["data"], ago: number, page: number, quote: string, confidence: number): T.RecordItem => ({
    id: newId(), record_id, pet_id, kind, data, date: day(now - ago * DAY), source: "upload",
    source_page: page, source_quote: quote, confidence, confirmed: false,
  });
  return [
    item("vaccine", { name: "Leptospirosis", value: "Lot 4471B" }, 40, 1, "LEPTO 4-WAY lot 4471B given SQ RR", 0.97),
    item("lab", { name: "Creatinine", value: "1.1", unit: "mg/dL" }, 40, 2, "CREA 1.1 mg/dL (0.5 - 1.8)", 0.95),
    item("medicine", { name: "Carprofen", dose: "75 mg", frequency: "Twice a day" }, 40, 2, "Carprofen 75mg tab, 1 tab BlD x 5d", 0.64),
    item("weight", { name: "Weight", value: "27.5", unit: "kg" }, 40, 1, "WT: 27.5 kg", 0.92),
  ];
};

const service = (sid: string, name: string, mode: VisitMode, duration_min: number, price_cents: number): T.Service => ({
  id: sid, name, mode, duration_min, price_cents, currency: "USD",
});

const clinics: T.Clinic[] = [
  {
    id: CLINIC.harbor, status: "active", name: "Harbor Animal Clinic", city: "San Diego", subdivision: "US-CA", timezone: "America/Los_Angeles",
    phone: "+16195550100", email: "hello@harboranimal.example", invite_code: "HARBOR-21", hours: "Mon to Fri, 8 AM to 6 PM",
    er_partner: { name: "Bayside 24h Pet Emergency", phone: "+16195550199", address: "1200 Harbor Drive, San Diego, CA" },
    cancel_cutoff_hours: 24, collect_at: "booking", refund_percent: 100,
    services: [service(sampleId(51), "Video visit", "video", 20, 6500), service(sampleId(52), "Clinic exam", "in_person", 30, 8500), service(sampleId(53), "Vaccine visit", "in_person", 15, 4500)],
    vets: [{ id: sampleId(61), name: "Dr. Anika Patel", license_regions: ["US-CA"] }, { id: sampleId(62), name: "Dr. Tomás Reyes", license_regions: ["US-CA"] }],
  },
  {
    id: CLINIC.saguaro, status: "active", name: "Saguaro Pet Hospital", city: "Phoenix", subdivision: "US-AZ", timezone: "America/Phoenix",
    phone: "+16025550130", email: "front@saguaropets.example", invite_code: "SAGUARO-7", hours: "Every day, 7 AM to 7 PM",
    er_partner: { name: "Valley Pet ER", phone: "+16025550188", address: "88 Camelback Road, Phoenix, AZ" },
    cancel_cutoff_hours: 12, collect_at: "after_visit", refund_percent: 100,
    services: [service(sampleId(54), "Advice by video", "video", 15, 4000), service(sampleId(55), "Clinic exam", "in_person", 30, 9000)],
    vets: [{ id: sampleId(63), name: "Dr. Wei Lin", license_regions: ["US-AZ"] }],
  },
  {
    id: CLINIC.mission, status: "active", name: "Mission Hills Vets", city: "San Diego", subdivision: "US-CA", timezone: "America/Los_Angeles",
    phone: "+16195550144", email: "care@missionhills.example", invite_code: "MISSION-4", hours: "Mon to Sat, 9 AM to 5 PM",
    er_partner: { name: "Bayside 24h Pet Emergency", phone: "+16195550199", address: "1200 Harbor Drive, San Diego, CA" },
    cancel_cutoff_hours: 24, collect_at: "booking", refund_percent: 0,
    services: [service(sampleId(56), "Clinic exam", "in_person", 30, 7800)], vets: [{ id: sampleId(64), name: "Dr. Ada Okafor", license_regions: ["US-CA"] }],
  },
];

/** `name` is what follows the "~". For a new account it is the address that signed up. */
function seed(scenario: string, name = ""): OwnerStore {
  const now = Date.now();
  const emptyCare = { feeding: "", medicines: "", behaviour: "", contacts: "" };
  const base: OwnerStore = {
    viewer: {
      profile: {
        full_name: "Maya Torres", email: "maya@example.com", phone: "+16195550123", address: "42 Juniper Street, San Diego, CA 92101",
        emergency_contact: "Sam Torres, +1 619 555 0177", avatar_path: null, locale: "en-US", timezone: "America/Los_Angeles",
        country: "US", subdivision: "US-CA", weight_unit: "lb",
      },
      role: "owner", household_name: "Torres home", onboarding_step: 6, access_until: null,
    },
    pets: [], records: [], items: [], reminders: [], clinics: structuredClone(clinics), linked: [CLINIC.harbor, CLINIC.saguaro], invites: [],
    visits: [], estimates: [], payments: [], cards: [], threads: [], notifications: [], links: [], checks: [], decisions: [], audit: [],
    rules: [], redFlags: [], templates: [], // openOwnerStore fills these
    members: [{ id: sampleId(101), name: "Maya Torres", email: "maya@example.com", role: "owner", expires_at: null, pending: false, invited_at: null, is_you: true }],
    settings: {
      notify: {
        visits: { in_app: true, email: true, push: false }, records: { in_app: true, email: false, push: false },
        reminders: { in_app: true, email: true, push: false }, messages: { in_app: true, email: true, push: false },
        estimates: { in_app: true, email: true, push: false }, payments: { in_app: true, email: true, push: false },
      },
      sessions: [
        { id: sampleId(102), device: "Chrome on Mac", last_active: iso(now), current: true },
        { id: sampleId(103), device: "Safari on iPhone", last_active: iso(now - 3 * 60 * MINUTE), current: false },
      ],
      two_factor: false, google_linked: true, pending_email: null,
      consents: [
        { id: sampleId(104), kind: "records_share", clinic_id: CLINIC.harbor, clinic_name: "Harbor Animal Clinic", text_version: "1", granted_at: iso(now - 200 * DAY), revoked_at: null },
        { id: sampleId(105), kind: "telemedicine", clinic_id: null, clinic_name: null, text_version: "1", granted_at: iso(now - 200 * DAY), revoked_at: null },
        { id: sampleId(106), kind: "ai_notice", clinic_id: null, clinic_name: null, text_version: "1", granted_at: iso(now - 200 * DAY), revoked_at: null },
        { id: sampleId(301), kind: "terms", clinic_id: null, clinic_name: null, text_version: "1", granted_at: iso(now - 200 * DAY), revoked_at: null },
      ],
      deletion_requested_at: null,
    },
  };

  if (scenario === "new") {
    base.viewer.onboarding_step = 1;
    base.viewer.household_name = "";
    base.viewer.profile = { ...base.viewer.profile, full_name: "", subdivision: null, address: null, phone: null, emergency_contact: null };
    base.linked = [];
    base.settings.consents = [];
    if (name.includes("@")) [base.viewer.profile, ...base.members].forEach((p) => (p.email = name));
    return base;
  }
  if (scenario === "empty") return base;

  const item = (pet_id: string, kind: RecordItemKind, data: T.RecordItem["data"], ago: number, source: T.RecordItem["source"], record_id: string | null = null): T.RecordItem => ({
    id: newId(), record_id, pet_id, kind, data, date: day(now - ago * DAY), source, source_page: record_id ? 1 : null, source_quote: null, confidence: null, confirmed: true,
  });

  base.pets = [
    {
      id: PET.olive, name: "Olive", species: "dog", breed: "Labrador Retriever", sex: "female", neutered: true, dob: day(now - 4.4 * 365 * DAY), microchip: "985112003456789",
      weight_kg: 27.5, photo_path: null, deceased_at: null, clinic_id: CLINIC.harbor, insurance: { provider: "Figwood Pet Insurance", policy_number: "FW-220418" },
      care_card: {
        feeding: "One cup of dry food at 7 AM and 6 PM. No table food.",
        medicines: "Half a joint tablet with breakfast.",
        behaviour: "Pulls on the lead near other dogs. Loves people. Hides during fireworks.",
        contacts: "Maya, +1 619 555 0123\nHarbor Animal Clinic, +1 619 555 0100",
      },
    },
    {
      id: PET.juniper, name: "Juniper", species: "cat", breed: "Domestic Shorthair", sex: "female", neutered: true, dob: day(now - 11.2 * 365 * DAY), microchip: null,
      weight_kg: 4.2, photo_path: null, deceased_at: null, clinic_id: CLINIC.harbor, insurance: null, care_card: { ...emptyCare, feeding: "Kidney diet wet food, half a pouch twice a day." },
    },
    {
      id: PET.biscuit, name: "Biscuit", species: "dog", breed: "Beagle", sex: "male", neutered: true, dob: day(now - 16 * 365 * DAY), microchip: null,
      weight_kg: 12.1, photo_path: null, deceased_at: iso(now - 420 * DAY), clinic_id: CLINIC.harbor, insurance: null, care_card: emptyCare,
    },
  ];
  base.records = [
    { id: sampleId(91), pet_id: PET.olive, file_name: "vaccine-card.jpg", status: "done", created_at: iso(now - 190 * DAY), url: SAMPLE_FILE },
    { id: sampleId(92), pet_id: PET.olive, file_name: "lab-results-november.pdf", status: "review", created_at: iso(now - 2 * DAY), url: SAMPLE_FILE },
    { id: sampleId(93), pet_id: PET.olive, file_name: "old-invoice.jpg", status: "failed", created_at: iso(now - 2 * DAY), url: SAMPLE_FILE },
  ];
  base.items = [
    ...readItems(PET.olive, sampleId(92), now),
    item(PET.olive, "vaccine", { name: "Rabies, 3 year" }, 340, "clinic"),
    item(PET.olive, "vaccine", { name: "Bordetella" }, 372, "upload", sampleId(91)),
    item(PET.olive, "allergy", { name: "Chicken", value: "Itchy skin" }, 600, "owner"),
    item(PET.olive, "medicine", { name: "Joint supplement", dose: "Half a tablet", frequency: "Once a day" }, 120, "clinic"),
    ...[[700, 24.1], [520, 25.6], [340, 26.8], [190, 28.3], [40, 27.5]].map(([ago, kg]) => item(PET.olive, "weight", { name: "Weight", value: String(kg), unit: "kg" }, ago, "clinic")),
    item(PET.juniper, "problem", { name: "Early kidney disease" }, 150, "clinic"),
    item(PET.juniper, "lab", { name: "Creatinine", value: "2.1", unit: "mg/dL" }, 150, "clinic"),
    ...[[400, 4.8], [150, 4.4], [30, 4.2]].map(([ago, kg]) => item(PET.juniper, "weight", { name: "Weight", value: String(kg), unit: "kg" }, ago, "clinic")),
  ];
  base.reminders = [
    { id: sampleId(107), pet_id: PET.olive, kind: "vaccine", title: "Bordetella booster", due_at: iso(now - 7 * DAY), status: "due", snoozed_until: null, visit_id: null },
    { id: sampleId(108), pet_id: PET.juniper, kind: "checkup", title: "Kidney blood test", due_at: iso(now + 12 * DAY), status: "due", snoozed_until: null, visit_id: null },
    { id: sampleId(109), pet_id: PET.juniper, kind: "medicine", title: "Phosphate binder refill", due_at: iso(now + 21 * DAY), status: "due", snoozed_until: null, visit_id: null },
    { id: sampleId(110), pet_id: PET.olive, kind: "checkup", title: "Yearly exam", due_at: iso(now + 95 * DAY), status: "due", snoozed_until: null, visit_id: null },
    { id: sampleId(111), pet_id: PET.olive, kind: "vaccine", title: "Rabies, 3 year", due_at: iso(now - 340 * DAY), status: "done", snoozed_until: null, visit_id: null },
  ];

  if (scenario === "sitter" || scenario === "sitter-ended") {
    base.viewer.role = "sitter";
    Object.assign(base.viewer.profile, { full_name: "Priya N.", email: "priya@example.com" });
    base.viewer.access_until = iso(now + (scenario === "sitter" ? 6 : -1) * DAY);
    return base;
  }
  if (scenario === "no-clinic") {
    base.linked = [];
    base.settings.consents = base.settings.consents.filter((c) => !c.clinic_id);
    base.pets.forEach((p) => (p.clinic_id = null));
    return base;
  }

  const visit = (v: Partial<T.Visit> & Pick<T.Visit, "id" | "pet_id" | "service_name" | "mode" | "status" | "reason"> & { start: number; min: number }): T.Visit => {
    const { start, min, ...rest } = v;
    const clinic = clinics.find((c) => c.id === (v.clinic_id ?? CLINIC.harbor)) ?? clinics[0];
    const vet = clinic.vets.find((x) => x.name === v.vet_name) ?? clinic.vets[0];
    const service = clinic.services.find((x) => x.name === v.service_name) ?? clinic.services[0];
    return {
      clinic_id: clinic.id, vet_id: vet.id, vet_name: vet.name, service_id: service.id, starts_at: iso(start), ends_at: iso(start + min * MINUTE), hold_expires_at: null,
      price_cents: 6500, currency: "USD", reminder_id: null, summary: null, plan: [], estimate_id: null, receipt_url: null, rating: null, ...rest,
    };
  };
  const nextMinute = Math.ceil(now / MINUTE) * MINUTE;
  base.visits = [
    visit({ id: VISIT.today, pet_id: PET.olive, service_name: "Video visit", mode: "video", status: "booked", reason: "Limping on the back left leg since Monday.", start: nextMinute + 8 * MINUTE, min: 20, receipt_url: "https://example.com/receipt/v1" }),
    visit({ id: VISIT.nextWeek, pet_id: PET.juniper, service_name: "Clinic exam", mode: "in_person", status: "booked", vet_name: "Dr. Tomás Reyes", reason: "Kidney check.", start: nextMinute + 5 * DAY, min: 30, price_cents: 8500, receipt_url: "https://example.com/receipt/v2" }),
    visit({ id: VISIT.unpaid, pet_id: PET.olive, clinic_id: CLINIC.saguaro, service_name: "Advice by video", mode: "video", status: "pending_payment", vet_name: "Dr. Wei Lin", reason: "Second opinion on joints.", start: nextMinute + 3 * DAY, min: 15, price_cents: 4000, hold_expires_at: iso(now + 10 * MINUTE) }),
    visit({
      id: VISIT.completed, pet_id: PET.olive, service_name: "Clinic exam", mode: "in_person", status: "completed", reason: "Yearly exam and bad breath.", start: now - 9 * DAY, min: 30, price_cents: 8500,
      receipt_url: "https://example.com/receipt/v3", estimate_id: ESTIMATE,
      summary: {
        headline: "Olive is in good shape, but one tooth needs attention.",
        found: "Heart, lungs and joints are normal. The upper left back tooth is cracked and the gum around it is sore.",
        watch_for: ["Stops eating or drops food", "Swelling on the left side of the face", "Vomiting after the pain tablets"],
        next_check: day(now + 20 * DAY),
        approved_at: iso(now - 9 * DAY + 40 * MINUTE),
      },
      plan: [
        { id: sampleId(112), kind: "medicine", title: "Carprofen, 75 mg", detail: "1 tablet at 8 AM and 8 PM with food, for 5 days", done: true },
        { id: sampleId(113), kind: "task", title: "Soft food only", detail: "Until the tooth is treated", done: false },
        { id: sampleId(114), kind: "next_check", title: "Dental check", detail: "In about 3 weeks", done: false },
      ],
    }),
    visit({ id: VISIT.lastYear, pet_id: PET.juniper, service_name: "Clinic exam", mode: "in_person", status: "completed", reason: "Yearly exam.", start: now - 430 * DAY, min: 30, price_cents: 8500, receipt_url: "https://example.com/receipt/last-year", estimate_id: OLD_ESTIMATE,
      summary: { headline: "Juniper is doing well for her age.", found: "Heart, teeth and weight are fine. We suggested a kidney blood test, because kidney trouble is common in older cats.", watch_for: [], next_check: null, approved_at: iso(now - 430 * DAY + 60 * MINUTE) } }),
    visit({ id: VISIT.cancelled, pet_id: PET.juniper, service_name: "Video visit", mode: "video", status: "cancelled", reason: "Not eating much.", start: now - 60 * DAY, min: 20, receipt_url: "https://example.com/receipt/cancelled" }),
  ];
  base.checks = [
    {
      id: sampleId(201), pet_id: PET.olive, visit_id: VISIT.today, problem: "limping", details: "She limps on the back left leg, worst after lying down. She still puts weight on it.", since: "few_days", eating: "normal", energy: "less", vomiting_count: "none",
      attachments: [{ name: "left-back-leg.jpg", preview: SAMPLE_PHOTO }, { name: "olive-walking.mov", preview: null }], question: null,
    },
    { id: sampleId(202), pet_id: PET.olive, visit_id: VISIT.completed, problem: "teeth", details: "Bad breath, and she chews on one side.", since: "longer", eating: "normal", energy: "normal", vomiting_count: "none", attachments: [], question: null },
  ];
  // What the plan of the finished visit asked for.
  base.reminders.push({ id: sampleId(203), pet_id: PET.olive, kind: "checkup", title: "Dental check", due_at: iso(zonedTime(day(now + 20 * DAY), 12, 0, base.viewer.profile.timezone)), status: "due", snoozed_until: null, visit_id: VISIT.completed });
  const agreed = (n: number, visit_id: string, ago: number) => ({ id: sampleId(n), kind: "booking" as const, clinic_id: CLINIC.harbor, clinic_name: "Harbor Animal Clinic", text_version: "1", granted_at: iso(now - ago * DAY), revoked_at: null, visit_id });
  base.settings.consents.push(agreed(204, VISIT.nextWeek, 2), agreed(205, VISIT.today, 1));
  base.estimates = [{
    id: ESTIMATE, clinic_id: CLINIC.harbor, pet_id: PET.olive, currency: "USD", status: "sent", created_at: iso(now - 8 * DAY), total_cents: 64000, deposit_cents: 16000,
    items: [{ label: "Dental cleaning under anaesthetic", amount_cents: 38000 }, { label: "Removal of one tooth", amount_cents: 18500 }, { label: "Dental X-rays", amount_cents: 7500 }],
    payment_plan_links: [{ label: "Pay monthly with the clinic's partner", url: "https://example.com/payment-plan" }], declined_reason: null,
  }, {
    id: OLD_ESTIMATE, clinic_id: CLINIC.harbor, pet_id: PET.juniper, currency: "USD", status: "sent", created_at: iso(now - 430 * DAY), total_cents: 14000, deposit_cents: 3500,
    items: [{ label: "Kidney blood test", amount_cents: 14000 }], payment_plan_links: [], declined_reason: null,
  }];
  const payment = (p: Partial<T.Payment> & Pick<T.Payment, "id" | "description" | "amount_cents">, ago: number): T.Payment => ({
    pet_id: PET.olive, clinic_id: CLINIC.harbor, visit_id: null, estimate_id: null, kind: "charge", currency: "USD", status: "paid", receipt_url: `https://example.com/receipt/${p.id}`, created_at: iso(now - ago * DAY), ...p,
  });
  base.payments = [
    payment({ id: sampleId(116), description: "Video visit", amount_cents: 6500, visit_id: VISIT.today }, 1),
    payment({ id: sampleId(128), description: "Clinic exam", amount_cents: 8500, pet_id: PET.juniper, visit_id: VISIT.nextWeek }, 2),
    payment({ id: sampleId(117), description: "Clinic exam", amount_cents: 8500, visit_id: VISIT.completed }, 9),
    payment({ id: sampleId(118), description: "Video visit", amount_cents: 6500, pet_id: PET.juniper, visit_id: VISIT.cancelled, kind: "refund", status: "refunded" }, 61),
    payment({ id: sampleId(130), description: "Video visit", amount_cents: 6500, pet_id: PET.juniper, visit_id: VISIT.cancelled }, 64),
    payment({ id: sampleId(131), description: "Clinic exam", amount_cents: 8500, pet_id: PET.juniper, visit_id: VISIT.lastYear }, 430),
  ];
  base.cards = [{ id: sampleId(119), clinic_id: CLINIC.harbor, brand: "Visa", last4: "4242" }];
  const message = (from: "owner" | "clinic", body: string, minutesAgo: number): T.Message => ({
    id: newId(), from, sender_name: from === "owner" ? "Maya Torres" : "Jo, front desk", body, photos: [], created_at: iso(now - minutesAgo * MINUTE),
  });
  base.threads = [
    { id: THREAD.today, clinic_id: CLINIC.harbor, pet_id: PET.olive, visit_id: VISIT.today, estimate_id: null, topic: "Video visit", messages: [message("owner", "Olive is still limping. Should I film her walking before the call?", 130), message("clinic", "Yes please. Ten seconds from the side is perfect. You can add it here.", 95)] },
    { id: THREAD.diet, clinic_id: CLINIC.harbor, pet_id: PET.juniper, visit_id: null, estimate_id: null, topic: "Kidney diet", messages: [message("clinic", "How is Juniper getting on with the new food?", 4000), message("owner", "She eats about half of it.", 3900)] },
  ];
  base.notifications = [
    { id: sampleId(120), kind: "visit_summary", payload: { name: "Olive" }, href: `/app/visits/${VISIT.completed}`, created_at: iso(now - 8 * DAY), read_at: null },
    { id: sampleId(121), kind: "message", payload: { name: "Harbor Animal Clinic" }, href: `/app/messages?thread=${THREAD.today}`, created_at: iso(now - 95 * MINUTE), read_at: null },
    { id: sampleId(122), kind: "record_ready", payload: { name: "lab-results-november.pdf" }, href: recordLink({ id: sampleId(92), pet_id: PET.olive }), created_at: iso(now - 2 * DAY), read_at: null },
    { id: sampleId(123), kind: "estimate", payload: { name: "Olive" }, href: `/app/estimates/${ESTIMATE}`, created_at: iso(now - 8 * DAY), read_at: iso(now - 7 * DAY) },
  ];
  base.links = [
    { id: sampleId(124), pet_id: PET.olive, scope: "vaccines", expires_at: iso(now + 5 * DAY), revoked_at: null, views: 3 },
    { id: sampleId(125), pet_id: PET.juniper, scope: "passport", expires_at: iso(now - 20 * DAY), revoked_at: null, views: 1 },
  ];
  base.members.push(
    { id: sampleId(126), name: "Sam Torres", email: "sam@example.com", role: "co_owner", expires_at: null, pending: false, invited_at: null, is_you: false },
    { id: sampleId(127), name: "Priya N.", email: "priya@example.com", role: "sitter", expires_at: iso(now + 6 * DAY), pending: false, invited_at: null, is_you: false },
  );
  if (scenario === "co-owner") {
    base.viewer.role = "co_owner";
    Object.assign(base.viewer.profile, { full_name: "Sam Torres", email: "sam@example.com", emergency_contact: "Maya Torres, +1 619 555 0123" });
    base.members.forEach((m) => (m.is_you = m.email === base.viewer.profile.email));
  }
  // A charge after a visit that did not go through, a visit in each end state, and one of each alert the full sample does not show.
  if (scenario === "owes") {
    base.visits.push(visit({ id: VISIT.owed, pet_id: PET.juniper, clinic_id: CLINIC.saguaro, service_name: "Advice by video", mode: "video", status: "completed", reason: "Eating less.", start: now - 2 * DAY, min: 15, price_cents: 4000 }));
    base.visits.push(
      visit({ id: VISIT.missed, pet_id: PET.olive, service_name: "Clinic exam", mode: "in_person", status: "no_show", reason: "Ear check.", start: now - 20 * DAY, min: 30, price_cents: 8500, receipt_url: "https://example.com/receipt/missed" }),
      visit({ id: VISIT.expired, pet_id: PET.olive, service_name: "Video visit", mode: "video", status: "expired", reason: "Itchy paws.", start: now - 12 * DAY, min: 20 }),
      visit({ id: VISIT.unclosed, pet_id: PET.juniper, clinic_id: CLINIC.saguaro, service_name: "Clinic exam", mode: "in_person", status: "booked", reason: "Weight check.", start: now - DAY, min: 30, price_cents: 9000 }),
    );
    base.payments.push(payment({ id: sampleId(132), description: "Clinic exam", amount_cents: 8500, visit_id: VISIT.missed }, 22));
    base.payments.unshift(payment({ id: sampleId(129), description: "Advice by video", amount_cents: 4000, pet_id: PET.juniper, clinic_id: CLINIC.saguaro, visit_id: VISIT.owed, status: "failed", receipt_url: null }, 2));
    // Not paid yet at a clinic that charges at booking, more than a week away.
    base.visits.push(visit({ id: VISIT.held, pet_id: PET.olive, service_name: "Clinic exam", mode: "in_person", status: "pending_payment", reason: "Stiff in the morning.", start: nextMinute + 10 * DAY, min: 30, price_cents: 8500, hold_expires_at: iso(now + 10 * MINUTE) }));
    base.payments.unshift(payment({ id: sampleId(115), description: "Clinic exam", amount_cents: 8500, visit_id: VISIT.held, status: "unpaid", receipt_url: null }, 0));
    // The clinic read the answers and wants to know more.
    base.checks.push({ id: sampleId(206), pet_id: PET.juniper, visit_id: VISIT.nextWeek, problem: "other", details: "Drinking more than usual.", since: "week", eating: "less", energy: "normal", vomiting_count: "none", attachments: [], question: "How many times a day does she drink? A photo of her water bowl helps too." });
    const alerts = [["more_info", "Harbor Animal Clinic", `/app/visits/${VISIT.nextWeek}`], ["payment_failed", "Advice by video", `/app/visits/${VISIT.owed}`], ["visit_soon", "Video visit", `/app/visits/${VISIT.today}`], ["visit_tomorrow", "Clinic exam", `/app/visits/${VISIT.nextWeek}`], ["reminder", "Bordetella booster", "/app/reminders"], ["receipt", "Video visit", "/app/payments"]] as const;
    base.notifications.unshift(...alerts.map(([kind, name, href]) => ({ id: newId(), kind, payload: { name }, href, created_at: iso(now), read_at: null })));
  }
  return base;
}

/** A slot is taken by any visit that is still going to happen. */
const BLOCKING = STATUS.visit.filter((x) => !["cancelled", "no_show", "expired"].includes(x));

export function openSlots(store: OwnerStore, clinic: T.Clinic, minutes: number, vetId: string | null): T.Slot[] {
  const now = Date.now();
  const taken = new Set(store.visits.filter((v) => BLOCKING.includes(v.status)).map((v) => `${v.vet_name}|${v.starts_at}`));
  const slots: T.Slot[] = [];
  for (let d = 0; d < 14; d++) {
    const key = dayKey(iso(now + d * DAY), clinic.timezone);
    if (new Date(key).getUTCDay() === 0) continue;
    clinic.vets.forEach((vet, i) => {
      if (vetId && vet.id !== vetId) return; // skipped here, so a vet has the same times with or without the filter
      for (let m = 9 * 60 + i * 15; m + minutes <= 17 * 60; m += 75) {
        const starts_at = iso(zonedTime(key, Math.floor(m / 60), m % 60, clinic.timezone));
        const free = Date.parse(starts_at) > now + 120 * MINUTE && !taken.has(`${vet.name}|${starts_at}`);
        if (free) slots.push({ starts_at, vet_id: vet.id });
      }
    });
  }
  return slots.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

/** The newest signed list for every animal, plus the one for this kind. Nothing until the list for every animal is live. */
export const redFlags = (s: OwnerStore, species: Species): T.RedFlag[] => {
  const live = (list: Species | "all") => s.redFlags.find((l) => l.species === list)?.versions[0]?.items;
  const everyone = live("all");
  return everyone ? [...new Set([...everyone, ...(live(species) ?? [])])].map((text) => ({ id: text, text })) : [];
};
