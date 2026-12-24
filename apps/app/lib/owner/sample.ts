import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { STATUS, type RecordItemKind, type Species, type VisitMode } from "@repo/core";
import { DAY, dayKey, MINUTE, zonedTime } from "@repo/core/owner/logic";
import type { Rule } from "@repo/core/rules/keys";
import type { Decision } from "@repo/core/rules/engine";
import { seedRules } from "@repo/core/rules/seed";
import type { AuditRow } from "@/lib/audit";
import { CLINIC, ESTIMATE, PET, sampleId, THREAD, VISIT } from "@/lib/sample-ids";
import type * as T from "./types";

// shortcut: made-up data kept in memory until the server restarts, delete this file when supabase/ exists

type StoredRecord = T.RecordFile & { ready_at?: number };
export type OwnerStore = {
  viewer: Omit<T.Viewer, "unread" | "now">;
  pets: T.Pet[];
  records: StoredRecord[];
  items: T.RecordItem[];
  reminders: T.Reminder[];
  clinics: T.Clinic[];
  linked: string[];
  visits: T.Visit[];
  estimates: T.Estimate[];
  payments: T.Payment[];
  cards: T.SavedCard[];
  threads: T.Thread[];
  notifications: T.Notification[];
  links: T.ShareLink[];
  checks: T.CheckIn[];
  rules: Rule[];
  decisions: (Decision & { visit_id: string })[];
  audit: AuditRow[];
  members: T.Member[];
  settings: T.AccountSettings;
};

const stores = ((globalThis as { __ownerDemo?: Map<string, OwnerStore> }).__ownerDemo ??= new Map());

/** One store per `demo` cookie: "full", "empty", "new", "no-clinic", "sitter" or "owes", plus an optional "~name" for tests. */
export async function openOwnerStore(): Promise<OwnerStore> {
  const key = (await cookies()).get("demo")?.value ?? "full";
  await io();
  const store = stores.get(key) ?? seed(key.split("~")[0]);
  stores.set(key, store);
  finishProcessing(store);
  return store;
}

/** Every sample upload opens this file. */
export const SAMPLE_FILE = "/sample-record.pdf";

export const newId = () => crypto.randomUUID();

const iso = (ms: number) => new Date(ms).toISOString();
const day = (ms: number) => iso(ms).slice(0, 10);

/** Stands in for the AI queue: a file is "read" three seconds after upload. Names containing "blurry" fail. */
function finishProcessing(store: OwnerStore) {
  for (const record of store.records) {
    if (record.status !== "processing" || !record.ready_at || record.ready_at > Date.now()) continue;
    if (record.file_name.includes("blurry")) {
      record.status = "failed";
      continue;
    }
    record.status = "review";
    store.items.push(...readItems(record.pet_id, record.id, Date.now()));
    store.notifications.unshift({
      id: newId(), kind: "record_ready", payload: { name: record.file_name },
      href: `/app/pets/${record.pet_id}/records/new`, created_at: iso(Date.now()), read_at: null,
    });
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
    id: CLINIC.harbor, name: "Harbor Animal Clinic", city: "San Diego", subdivision: "US-CA", timezone: "America/Los_Angeles",
    phone: "+16195550100", email: "hello@harboranimal.example", invite_code: "HARBOR-21", hours: "Mon to Fri, 8 AM to 6 PM",
    er_partner: { name: "Bayside 24h Pet Emergency", phone: "+16195550199", address: "1200 Harbor Drive, San Diego, CA" },
    cancel_cutoff_hours: 24, collect_at: "booking", refund_percent: 100,
    services: [service(sampleId(51), "Video visit", "video", 20, 6500), service(sampleId(52), "Clinic exam", "in_person", 30, 8500), service(sampleId(53), "Vaccine visit", "in_person", 15, 4500)],
    vets: [{ id: sampleId(61), name: "Dr. Anika Patel", license_regions: ["US-CA"] }, { id: sampleId(62), name: "Dr. Tomás Reyes", license_regions: ["US-CA"] }],
  },
  {
    id: CLINIC.saguaro, name: "Saguaro Pet Hospital", city: "Phoenix", subdivision: "US-AZ", timezone: "America/Phoenix",
    phone: "+16025550130", email: "front@saguaropets.example", invite_code: "SAGUARO-7", hours: "Every day, 7 AM to 7 PM",
    er_partner: { name: "Valley Pet ER", phone: "+16025550188", address: "88 Camelback Road, Phoenix, AZ" },
    cancel_cutoff_hours: 12, collect_at: "after_visit", refund_percent: 100,
    services: [service(sampleId(54), "Advice by video", "video", 15, 4000), service(sampleId(55), "Clinic exam", "in_person", 30, 9000)],
    vets: [{ id: sampleId(63), name: "Dr. Wei Lin", license_regions: ["US-AZ"] }],
  },
  {
    id: CLINIC.mission, name: "Mission Hills Vets", city: "San Diego", subdivision: "US-CA", timezone: "America/Los_Angeles",
    phone: "+16195550144", email: "care@missionhills.example", invite_code: "MISSION-4", hours: "Mon to Sat, 9 AM to 5 PM",
    er_partner: { name: "Bayside 24h Pet Emergency", phone: "+16195550199", address: "1200 Harbor Drive, San Diego, CA" },
    cancel_cutoff_hours: 24, collect_at: "booking", refund_percent: 100,
    services: [service(sampleId(56), "Clinic exam", "in_person", 30, 7800)], vets: [{ id: sampleId(64), name: "Dr. Ada Okafor", license_regions: ["US-CA"] }],
  },
];

function seed(scenario: string): OwnerStore {
  const now = Date.now();
  const emptyCare = { feeding: "", medicines: "", behaviour: "", contacts: "" };
  const base: OwnerStore = {
    viewer: {
      profile: {
        full_name: "Maya Torres", email: "maya@example.com", phone: "+16195550123", address: "42 Juniper Street, San Diego, CA 92101",
        emergency_contact: "Sam Torres, +1 619 555 0177", avatar_path: null, locale: "en-US", timezone: "America/Los_Angeles",
        country: "US", subdivision: "US-CA", weight_unit: "lb",
      },
      role: "owner", household_name: "Torres home", onboarding_step: 6,
    },
    pets: [], records: [], items: [], reminders: [], clinics: structuredClone(clinics), linked: [CLINIC.harbor, CLINIC.saguaro],
    visits: [], estimates: [], payments: [], cards: [], threads: [], notifications: [], links: [], checks: [], decisions: [], audit: [],
    // The spec's seed rows. California's exam rule starts on 2027-01-01, so it starts early here to keep the sample steady.
    rules: seedRules(day(now)).map((r) => (r.key === "vcpr_validity" ? { ...r, effective_from: "2020-01-01" } : r)),
    members: [{ id: sampleId(101), name: "Maya Torres", email: "maya@example.com", role: "owner", expires_at: null, pending: false, is_you: true }],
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
      two_factor: false, google_linked: true,
      consents: [
        { id: sampleId(104), kind: "records_share", clinic_id: CLINIC.harbor, clinic_name: "Harbor Animal Clinic", granted_at: iso(now - 200 * DAY), revoked_at: null },
        { id: sampleId(105), kind: "telemedicine", clinic_id: null, clinic_name: null, granted_at: iso(now - 200 * DAY), revoked_at: null },
        { id: sampleId(106), kind: "ai_notice", clinic_id: null, clinic_name: null, granted_at: iso(now - 200 * DAY), revoked_at: null },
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
    { id: sampleId(107), pet_id: PET.olive, kind: "vaccine", title: "Bordetella booster", due_at: iso(now - 7 * DAY), status: "due", snoozed_until: null },
    { id: sampleId(108), pet_id: PET.juniper, kind: "checkup", title: "Kidney blood test", due_at: iso(now + 12 * DAY), status: "due", snoozed_until: null },
    { id: sampleId(109), pet_id: PET.juniper, kind: "medicine", title: "Phosphate binder refill", due_at: iso(now + 21 * DAY), status: "due", snoozed_until: null },
    { id: sampleId(110), pet_id: PET.olive, kind: "checkup", title: "Yearly exam", due_at: iso(now + 95 * DAY), status: "due", snoozed_until: null },
    { id: sampleId(111), pet_id: PET.olive, kind: "vaccine", title: "Rabies, 3 year", due_at: iso(now - 340 * DAY), status: "done", snoozed_until: null },
  ];

  if (scenario === "sitter") {
    base.viewer.role = "sitter";
    base.pets = base.pets.filter((p) => !p.deceased_at);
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
      price_cents: 6500, currency: "USD", intake_done: false, photos: 0, summary: null, plan: [], estimate_id: null, receipt_url: null, rating: null, ...rest,
    };
  };
  const nextMinute = Math.ceil(now / MINUTE) * MINUTE;
  base.visits = [
    visit({ id: VISIT.today, pet_id: PET.olive, service_name: "Video visit", mode: "video", status: "booked", reason: "Limping on the back left leg since Monday.", start: nextMinute + 8 * MINUTE, min: 20, intake_done: true, photos: 2, receipt_url: "https://example.com/receipt/v1" }),
    visit({ id: VISIT.nextWeek, pet_id: PET.juniper, service_name: "Clinic exam", mode: "in_person", status: "booked", vet_name: "Dr. Tomás Reyes", reason: "Kidney check.", start: nextMinute + 5 * DAY, min: 30, price_cents: 8500, receipt_url: "https://example.com/receipt/v2" }),
    visit({ id: VISIT.unpaid, pet_id: PET.olive, clinic_id: CLINIC.saguaro, service_name: "Advice by video", mode: "video", status: "pending_payment", vet_name: "Dr. Wei Lin", reason: "Second opinion on joints.", start: nextMinute + 3 * DAY, min: 15, price_cents: 4000, hold_expires_at: iso(now + 10 * MINUTE) }),
    visit({
      id: VISIT.completed, pet_id: PET.olive, service_name: "Clinic exam", mode: "in_person", status: "completed", reason: "Yearly exam and bad breath.", start: now - 9 * DAY, min: 30, price_cents: 8500,
      intake_done: true, receipt_url: "https://example.com/receipt/v3", estimate_id: ESTIMATE,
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
    visit({ id: VISIT.lastYear, pet_id: PET.juniper, service_name: "Clinic exam", mode: "in_person", status: "completed", reason: "Yearly exam.", start: now - 430 * DAY, min: 30, price_cents: 8500, receipt_url: "https://example.com/receipt/last-year" }),
    visit({ id: VISIT.cancelled, pet_id: PET.juniper, service_name: "Video visit", mode: "video", status: "cancelled", reason: "Not eating much.", start: now - 60 * DAY, min: 20 }),
  ];
  base.estimates = [{
    id: ESTIMATE, clinic_id: CLINIC.harbor, pet_id: PET.olive, currency: "USD", status: "sent", created_at: iso(now - 8 * DAY), total_cents: 64000, deposit_cents: 16000,
    items: [{ label: "Dental cleaning under anaesthetic", amount_cents: 38000 }, { label: "Removal of one tooth", amount_cents: 18500 }, { label: "Dental X-rays", amount_cents: 7500 }],
    payment_plan_links: [{ label: "Pay monthly with the clinic's partner", url: "https://example.com/payment-plan" }],
  }];
  const payment = (p: Partial<T.Payment> & Pick<T.Payment, "id" | "description" | "amount_cents">, ago: number): T.Payment => ({
    pet_id: PET.olive, clinic_id: CLINIC.harbor, visit_id: null, kind: "charge", currency: "USD", status: "paid", receipt_url: `https://example.com/receipt/${p.id}`, created_at: iso(now - ago * DAY), ...p,
  });
  base.payments = [
    payment({ id: sampleId(115), description: "Advice by video", amount_cents: 4000, clinic_id: CLINIC.saguaro, visit_id: VISIT.unpaid, status: "unpaid", receipt_url: null }, 0),
    payment({ id: sampleId(116), description: "Video visit", amount_cents: 6500, visit_id: VISIT.today }, 1),
    payment({ id: sampleId(128), description: "Clinic exam", amount_cents: 8500, pet_id: PET.juniper, visit_id: VISIT.nextWeek }, 2),
    payment({ id: sampleId(117), description: "Clinic exam", amount_cents: 8500, visit_id: VISIT.completed }, 9),
    payment({ id: sampleId(118), description: "Video visit, cancelled", amount_cents: 6500, pet_id: PET.juniper, visit_id: VISIT.cancelled, kind: "refund", status: "refunded" }, 61),
  ];
  base.cards = [{ id: sampleId(119), clinic_id: CLINIC.harbor, brand: "Visa", last4: "4242" }];
  const message = (from: "owner" | "clinic", body: string, minutesAgo: number): T.Message => ({
    id: newId(), from, sender_name: from === "owner" ? "Maya Torres" : "Jo, front desk", body, photos: [], created_at: iso(now - minutesAgo * MINUTE),
  });
  base.threads = [
    { id: THREAD.today, clinic_id: CLINIC.harbor, pet_id: PET.olive, visit_id: VISIT.today, topic: "Video visit", messages: [message("owner", "Olive is still limping. Should I film her walking before the call?", 130), message("clinic", "Yes please. Ten seconds from the side is perfect. You can add it here.", 95)] },
    { id: THREAD.diet, clinic_id: CLINIC.harbor, pet_id: PET.juniper, visit_id: null, topic: "Kidney diet", messages: [message("clinic", "How is Juniper getting on with the new food?", 4000), message("owner", "She eats about half of it.", 3900)] },
  ];
  base.notifications = [
    { id: sampleId(120), kind: "visit_summary", payload: { name: "Olive" }, href: `/app/visits/${VISIT.completed}`, created_at: iso(now - 8 * DAY), read_at: null },
    { id: sampleId(121), kind: "message", payload: { name: "Harbor Animal Clinic" }, href: `/app/messages?thread=${THREAD.today}`, created_at: iso(now - 95 * MINUTE), read_at: null },
    { id: sampleId(122), kind: "record_ready", payload: { name: "lab-results-november.pdf" }, href: `/app/pets/${PET.olive}/records/new`, created_at: iso(now - 2 * DAY), read_at: null },
    { id: sampleId(123), kind: "estimate", payload: { name: "Olive" }, href: `/app/estimates/${ESTIMATE}`, created_at: iso(now - 8 * DAY), read_at: iso(now - 7 * DAY) },
  ];
  base.links = [
    { id: sampleId(124), pet_id: PET.olive, scope: "vaccines", expires_at: iso(now + 5 * DAY), revoked_at: null, views: 3 },
    { id: sampleId(125), pet_id: PET.juniper, scope: "passport", expires_at: iso(now - 20 * DAY), revoked_at: null, views: 1 },
  ];
  base.members.push(
    { id: sampleId(126), name: "Sam Torres", email: "sam@example.com", role: "co_owner", expires_at: null, pending: false, is_you: false },
    { id: sampleId(127), name: "Priya N.", email: "priya@example.com", role: "sitter", expires_at: iso(now + 6 * DAY), pending: false, is_you: false },
  );
  // A charge after a visit that did not go through, and one of each alert the full sample does not show.
  if (scenario === "owes") {
    base.visits.push(visit({ id: VISIT.owed, pet_id: PET.juniper, clinic_id: CLINIC.saguaro, service_name: "Advice by video", mode: "video", status: "completed", reason: "Eating less.", start: now - 2 * DAY, min: 15, price_cents: 4000 }));
    base.payments.unshift(payment({ id: sampleId(129), description: "Advice by video", amount_cents: 4000, pet_id: PET.juniper, clinic_id: CLINIC.saguaro, visit_id: VISIT.owed, status: "failed", receipt_url: null }, 2));
    const alerts = [["payment_failed", "Advice by video", `/app/visits/${VISIT.owed}`], ["visit_soon", "Video visit", `/app/visits/${VISIT.today}`], ["visit_tomorrow", "Clinic exam", `/app/visits/${VISIT.nextWeek}`], ["reminder", "Bordetella booster", "/app/reminders"], ["receipt", "Video visit", "/app/payments"]] as const;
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

// The spec's starter list (page 7). The pilot vet still has to sign it off.
const everyone = ["Trouble breathing, or blue or pale gums", "Collapsed or cannot stand", "Having a seizure", "Bleeding that will not stop", "Hit by a car or had a bad fall", "Ate something toxic: chocolate, xylitol, grapes or raisins, rat poison, antifreeze or human medicine", "Signs of heatstroke", "Eye injury"];
const extra: Partial<Record<Species, string[]>> = {
  dog: ["Swollen, hard belly with retching and nothing coming up"],
  cat: ["Male cat straining to pee with little or no urine", "Breathing with an open mouth", "Ate any part of a lily"],
  rabbit: ["No food or droppings for 12 hours"],
};
export const redFlags = (species: Species): T.RedFlag[] =>
  [...everyone, ...(extra[species] ?? [])].map((text, i) => ({ id: `${species}-${i}`, text }));
