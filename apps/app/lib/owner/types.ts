import type { Locale, RecordItemKind, Species, Status, VisitMode } from "@repo/core";
import type { checkInSchema, CONSENT_KINDS, DECLINE_REASONS, notifySchema, SHARE_SCOPES } from "@repo/core/owner/schemas";
import type { z } from "zod";
import type { ClinicStatus } from "@/lib/admin/types";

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
  access_until: string | null; // a sitter's own household_members.expires_at
  deletion_requested_at: string | null; // set while the account is closed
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
  data: { name: string; value?: string; unit?: string; dose?: string; frequency?: string; ended_on?: string }; // ended_on: the day a medicine was stopped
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
  item: RecordItem | null; // null for a visit
};

export type Reminder = {
  id: string;
  pet_id: string;
  kind: "vaccine" | "checkup" | "medicine";
  title: string;
  due_at: string;
  status: "due" | "done";
  snoozed_until: string | null; // not in spec
  visit_id: string | null; // the visit whose plan it came from. Not in spec.
};

export type Service = { id: string; name: string; mode: VisitMode; duration_min: number; price_cents: number; currency: string };

export type Clinic = {
  id: string;
  status: ClinicStatus; // owners can book only while it is active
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
  reminder_id: string | null; // the reminder it was booked from. Not in spec.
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
  declined_reason: (typeof DECLINE_REASONS)[number] | null;
  created_at: string;
};

export type Payment = {
  id: string;
  pet_id: string;
  clinic_id: string;
  visit_id: string | null;
  estimate_id: string | null;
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
export type Thread = {
  id: string;
  clinic_id: string;
  pet_id: string;
  visit_id: string | null;
  estimate_id: string | null; // not in spec
  topic: string;
  messages: Message[];
};

export type Notification = {
  id: string;
  kind: "visit_summary" | "record_ready" | "record_failed" | "estimate" | "message" | "visit" | "visit_tomorrow" | "visit_soon" | "reminder" | "receipt" | "payment_failed" | "more_info";
  /** What the message is about: a pet, a clinic, a file or a service. The page builds the sentence, so it can be translated. */
  payload: { name: string };
  href: string;
  created_at: string;
  read_at: string | null;
};

export type ShareScope = (typeof SHARE_SCOPES)[number];
export type ShareLink = { id: string; pet_id: string; scope: ShareScope; expires_at: string; revoked_at: string | null; views: number };

export type Member = { id: string; name: string; email: string; role: Role; expires_at: string | null; pending: boolean; invited_at: string | null; is_you: boolean }; // pending and invited_at: not in spec
export type ClinicInvite = { id: string; name: string; email: string; sent_at: string }; // not in spec

export type NotifyMatrix = z.infer<typeof notifySchema>;
export type OnboardingConsent = (typeof CONSENT_KINDS)[number];
export type ConsentKind = OnboardingConsent | "booking"; // "booking" is given with each booking

export type AccountSettings = {
  notify: NotifyMatrix; // not in spec
  sessions: { id: string; device: string; last_active: string; current: boolean }[];
  two_factor: boolean;
  google_linked: boolean;
  pending_email: string | null; // waiting for the owner to open the link sent there
  consents: { id: string; kind: ConsentKind; clinic_id: string | null; clinic_name: string | null; text_version: string; granted_at: string; revoked_at: string | null; visit_id?: string }[]; // visit_id: not in spec
  deletion_requested_at: string | null;
};

export type RedFlag = { id: string; text: string };
/** The answers of one symptom check. With a `visit_id` they are that visit's intake, and `question` is what the clinic still wants to know (intake status needs_info). */
export type CheckIn = z.output<typeof checkInSchema> & { id: string; question: string | null };
