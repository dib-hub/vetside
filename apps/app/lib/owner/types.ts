import type { Locale, RecordItemKind, Species, Status, VisitMode } from "@repo/core";
import type { AMOUNTS, CONSENT_KINDS, notifySchema, PROBLEMS, SHARE_SCOPES, SINCE } from "@repo/core/owner/schemas";
import type { z } from "zod";

// Field names match the spec's tables (page 3), so real rows fit. "Not in spec" marks what those tables lack.

export type Role = "owner" | "co_owner" | "sitter";

export type Profile = {
  full_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  emergency_contact: string | null;
  avatar_path: string | null;
  locale: Locale;
  timezone: string;
  country: string;
  subdivision: string | null;
  weight_unit: "kg" | "lb"; // not in spec
};

export type Viewer = {
  profile: Profile;
  role: Role;
  household_name: string;
  onboarding_step: number; // 1 to 5, then 6 when finished. Not in spec.
  unread: number;
  now: number;
};

export type CareCard = { feeding: string; medicines: string; behaviour: string; contacts: string };

export type Pet = {
  id: string;
  name: string;
  species: Species;
  breed: string | null;
  sex: "male" | "female" | "unknown";
  neutered: boolean | null;
  dob: string | null;
  microchip: string | null;
  weight_kg: number | null;
  photo_path: string | null;
  deceased_at: string | null;
  clinic_id: string | null; // from patient_links
  insurance: { provider: string; policy_number: string } | null; // not in spec
  care_card: CareCard; // not in spec
};

export type RecordFile = { id: string; pet_id: string; file_name: string; status: Status<"record">; created_at: string; url: string }; // url: a signed link, 5 minutes

export type RecordItem = {
  id: string;
  record_id: string | null;
  pet_id: string;
  kind: RecordItemKind;
  data: { name: string; value?: string; unit?: string; dose?: string; frequency?: string };
  date: string;
  source: "upload" | "clinic" | "owner";
  source_page: number | null;
  source_quote: string | null;
  confidence: number | null;
  confirmed: boolean;
};

export type TimelineEvent = {
  id: string;
  type: RecordItemKind | "visit";
  title: string;
  detail: string | null;
  date: string;
  source: RecordItem["source"];
  confirmed: boolean;
  href: string | null;
};

export type Reminder = {
  id: string;
  pet_id: string;
  kind: "vaccine" | "checkup" | "medicine";
  title: string;
  due_at: string;
  status: "due" | "done";
  snoozed_until: string | null; // not in spec
};

export type Service = { id: string; name: string; mode: VisitMode; duration_min: number; price_cents: number; currency: string };

export type Clinic = {
  id: string;
  name: string;
  city: string;
  subdivision: string;
  timezone: string;
  phone: string;
  email: string;
  invite_code: string; // not in spec
  hours: string;
  er_partner: { name: string; phone: string; address: string };
  cancel_cutoff_hours: number;
  collect_at: "booking" | "after_visit";
  refund_percent: number; // the clinic's refund rule, from clinics.settings
  services: Service[];
  vets: { id: string; name: string; license_regions: string[] }[];
};

export type Slot = { starts_at: string; vet_id: string };

export type PlanItem = { id: string; kind: "medicine" | "task" | "next_check"; title: string; detail: string; done: boolean };

export type Visit = {
  id: string;
  pet_id: string;
  clinic_id: string;
  service_id: string;
  vet_id: string;
  vet_name: string;
  service_name: string;
  mode: VisitMode;
  starts_at: string;
  ends_at: string;
  status: Status<"visit">;
  hold_expires_at: string | null;
  price_cents: number;
  currency: string;
  reason: string;
  intake_done: boolean;
  photos: number;
  // Filled in only after a vet approves and sends it.
  summary: { headline: string; found: string; watch_for: string[]; next_check: string | null; approved_at: string } | null;
  plan: PlanItem[];
  estimate_id: string | null;
  receipt_url: string | null;
  rating: { stars: number; comment: string } | null; // not in spec
};

export type Estimate = {
  id: string;
  clinic_id: string;
  pet_id: string;
  items: { label: string; amount_cents: number }[];
  total_cents: number;
  deposit_cents: number;
  currency: string;
  status: Exclude<Status<"estimate">, "draft">;
  payment_plan_links: { label: string; url: string }[];
  created_at: string;
};

export type Payment = {
  id: string;
  pet_id: string;
  clinic_id: string;
  visit_id: string | null;
  kind: "charge" | "deposit" | "refund";
  description: string;
  amount_cents: number;
  currency: string;
  status: "paid" | "unpaid" | "failed" | "refunded";
  receipt_url: string | null;
  created_at: string;
};

export type SavedCard = { id: string; clinic_id: string; brand: string; last4: string };
export type Message = { id: string; from: "owner" | "clinic"; sender_name: string; body: string; photos: string[]; created_at: string };
export type Thread = { id: string; clinic_id: string; pet_id: string; visit_id: string | null; topic: string; messages: Message[] };

export type Notification = {
  id: string;
  kind: "visit_summary" | "record_ready" | "estimate" | "message" | "visit" | "visit_tomorrow" | "visit_soon" | "reminder" | "receipt" | "payment_failed";
  /** What the message is about: a pet, a clinic, a file or a service. The page builds the sentence, so it can be translated. */
  payload: { name: string };
  href: string;
  created_at: string;
  read_at: string | null;
};

export type ShareScope = (typeof SHARE_SCOPES)[number];
export type ShareLink = { id: string; pet_id: string; scope: ShareScope; expires_at: string; revoked_at: string | null; views: number };

export type Member = { id: string; name: string; email: string; role: Role; expires_at: string | null; pending: boolean; is_you: boolean };

export type NotifyMatrix = z.infer<typeof notifySchema>;
export type ConsentKind = (typeof CONSENT_KINDS)[number];

export type AccountSettings = {
  notify: NotifyMatrix; // not in spec
  sessions: { id: string; device: string; last_active: string; current: boolean }[];
  two_factor: boolean;
  google_linked: boolean;
  consents: { id: string; kind: ConsentKind; clinic_id: string | null; clinic_name: string | null; granted_at: string; revoked_at: string | null }[];
  deletion_requested_at: string | null;
};

export type RedFlag = { id: string; text: string };
export type CheckIn = { id: string; pet_id: string; problem: (typeof PROBLEMS)[number]; details: string; since: (typeof SINCE)[number]; eating: (typeof AMOUNTS)[number]; photos: number };
