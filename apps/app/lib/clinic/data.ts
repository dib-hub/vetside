import { STATUS } from "@repo/core";
import { z } from "zod";
import auditLogJson from "@/data/clinic/audit-log.json";
import availabilityJson from "@/data/clinic/availability.json";
import clinicJson from "@/data/clinic/clinic.json";
import clinicPageJson from "@/data/clinic/clinic-page.json";
import estimatesJson from "@/data/clinic/estimates.json";
import followUpsJson from "@/data/clinic/follow-ups.json";
import importsJson from "@/data/clinic/imports.json";
import intakesJson from "@/data/clinic/intakes.json";
import invitesJson from "@/data/clinic/invites.json";
import notificationsJson from "@/data/clinic/notifications.json";
import patientsJson from "@/data/clinic/patients.json";
import paymentsJson from "@/data/clinic/payments.json";
import plansJson from "@/data/clinic/plans.json";
import recordsJson from "@/data/clinic/records.json";
import reminderProtocolsJson from "@/data/clinic/reminder-protocols.json";
import remindersJson from "@/data/clinic/reminders.json";
import referralClinicsJson from "@/data/clinic/referral-clinics.json";
import referralsJson from "@/data/clinic/referrals.json";
import reportsJson from "@/data/clinic/reports.json";
import ruleDecisionsJson from "@/data/clinic/rule-decisions.json";
import rulesJson from "@/data/clinic/rules.json";
import servicesJson from "@/data/clinic/services.json";
import staffJson from "@/data/clinic/staff.json";
import subscriptionJson from "@/data/clinic/subscription.json";
import templatesJson from "@/data/clinic/templates.json";
import threadsJson from "@/data/clinic/threads.json";
import timeOffJson from "@/data/clinic/time-off.json";
import twoStepJson from "@/data/clinic/two-step.json";
import vcprEventsJson from "@/data/clinic/vcpr-events.json";
import visitNotesJson from "@/data/clinic/visit-notes.json";
import visitsJson from "@/data/clinic/visits.json";
import { ROLES } from "@/lib/auth/roles";
import { isForToday } from "./board";
import { dateInZone } from "./dates";
import { DECLINE_REASONS } from "./estimates";
import { IMPORT_FIELDS } from "./import";
import { CHANNELS, NOTIFICATION_KINDS } from "./notifications";
import { REFERRAL_DIRECTIONS, REFERRAL_URGENCIES } from "./referrals";
import { COUNTRIES, LICENSE_REGIONS } from "./regions";
import { AVAILABILITY_MODES, COLLECT, CREDENTIALS, LANGUAGES, LATE_CANCEL_REFUNDS, SERVICE_MODES, SPECIES } from "./setup-schemas";
import { DEMO_PLANS, PLANS } from "./subscription";
import { DRUG_CLASSES, VISIT_PATHS } from "./visit-path";

// The only file that reads the dummy JSON. The backend replaces these function bodies; screens stay as they are.

const dayHoursSchema = z.object({ isOpen: z.boolean(), from: z.iso.time(), to: z.iso.time() });

const clinicSchema = z.object({
  name: z.string(),
  slug: z.string(),
  country: z.enum(COUNTRIES),
  subdivision: z.string(),
  timezone: z.string(),
  phone: z.e164(),
  email: z.email(),
  now: z.iso.datetime(),
  locations: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      address: z.string(),
      phone: z.e164(),
      /** Monday first. */
      hours: z.array(dayHoursSchema).length(7),
    }),
  ),
  settings: z.object({
    currency: z.string().length(3),
    stripeStatus: z.enum(["not_connected", "pending", "active"]),
    collect: z.enum(COLLECT),
    cancellationCutoffHours: z.int(),
    lateCancelRefund: z.enum(LATE_CANCEL_REFUNDS),
    paymentPlanLinks: z.array(z.object({ name: z.string(), url: z.url() })),
    erPartner: z.object({ name: z.string(), phone: z.e164(), address: z.string() }).nullable(),
    rulesReviewedOn: z.iso.date().nullable(),
    pagePublished: z.boolean(),
    /** How soon and how far ahead owners can book online. */
    minNoticeHours: z.int(),
    maxDaysAhead: z.int(),
    /** Days without news before an open referral is highlighted. */
    referralOverdueDays: z.int(),
  }),
});
export type Clinic = z.infer<typeof clinicSchema>;

const serviceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  mode: z.enum(SERVICE_MODES),
  durationMin: z.int(),
  priceCents: z.int(),
  currency: z.string().length(3),
  depositCents: z.int(),
  bufferMin: z.int(),
});
export type Service = z.infer<typeof serviceSchema>;

const staffMemberSchema = z.object({
  id: z.uuid(),
  fullName: z.string(),
  role: z.enum(ROLES),
  email: z.email(),
  twoStepSetUp: z.boolean(),
  credentials: z.enum(CREDENTIALS).nullable(),
  licenses: z.array(z.object({ region: z.enum(LICENSE_REGIONS), number: z.string(), expiresOn: z.iso.date() })),
  species: z.array(z.enum(SPECIES)),
  languages: z.array(z.enum(LANGUAGES)),
  bio: z.string(),
  showOnPage: z.boolean(),
});
export type StaffMember = z.infer<typeof staffMemberSchema>;

const inviteSchema = z.object({
  token: z.string(),
  status: z.enum(["open", "expired", "accepted"]),
  staffId: z.uuid(),
  invitedById: z.uuid(),
});

const twoStepSchema = z.object({
  secret: z.string(),
  qrCode: z.string().startsWith("data:image/svg+xml"),
  demoCode: z.string(),
});

const visitSchema = z.object({
  id: z.uuid(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  vetId: z.uuid(),
  locationId: z.uuid(),
  serviceId: z.uuid(),
  mode: z.enum(SERVICE_MODES),
  /** What the service cost on the day of the booking. A new price list changes no visit. */
  priceCents: z.int(),
  depositCents: z.int(),
  currency: z.string().length(3),
  status: z.enum(STATUS.visit),
  intakeStatus: z.enum(STATUS.intake),
  ownerSummaryStatus: z.enum(STATUS.ownerSummary).nullable(),
  patientId: z.uuid(),
  pet: z.object({
    name: z.string(),
    species: z.enum(SPECIES),
    breed: z.string(),
  }),
  ownerName: z.string(),
  ownerTimezone: z.string(),
  reason: z.string(),
});
export type Visit = z.infer<typeof visitSchema>;

/** Hours a vet can be booked in, repeated every week. */
const availabilityRuleSchema = z.object({
  id: z.uuid(),
  vetId: z.uuid(),
  locationId: z.uuid(),
  /** 0 is Monday. */
  weekday: z.int().min(0).max(6),
  from: z.iso.time(),
  to: z.iso.time(),
  mode: z.enum(AVAILABILITY_MODES),
});
export type AvailabilityRule = z.infer<typeof availabilityRuleSchema>;

const timeOffSchema = z.object({
  id: z.uuid(),
  vetId: z.uuid(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  reason: z.string(),
});
export type TimeOff = z.infer<typeof timeOffSchema>;

const templateSchema = z.object({
  id: z.uuid(),
  kind: z.enum(["email", "follow_up", "reminder", "saved_reply", "auto_reply"]),
  locale: z.string(),
  name: z.string(),
  /** Empty for a message in the console, which has none. */
  subject: z.string(),
  body: z.string(),
});
export type Template = z.infer<typeof templateSchema>;

const estimateSchema = z.object({
  id: z.uuid(),
  patientId: z.uuid(),
  petName: z.string(),
  ownerName: z.string(),
  visitId: z.uuid().nullable(),
  createdById: z.uuid(),
  status: z.enum(STATUS.estimate),
  lines: z.array(
    z.object({ id: z.uuid(), description: z.string(), quantity: z.int().positive(), priceCents: z.int().positive() }),
  ),
  /** Paid when the owner accepts. 0 when none is asked. */
  depositCents: z.int(),
  currency: z.string().length(3),
  sentAt: z.iso.datetime().nullable(),
  answeredAt: z.iso.datetime().nullable(),
  declinedReason: z.enum(DECLINE_REASONS).nullable(),
});
export type Estimate = z.infer<typeof estimateSchema>;
export type EstimateLine = Estimate["lines"][number];

/** The work to win back one declined estimate. */
const followUpSchema = z.object({
  id: z.uuid(),
  estimateId: z.uuid(),
  patientId: z.uuid(),
  stage: z.enum(STATUS.followUp),
  /** Null when a visit is booked or the follow-up is closed. */
  nextActionOn: z.iso.date().nullable(),
  assigneeId: z.uuid().nullable(),
  /** The booked visit that closes it as won once it is paid. */
  visitId: z.uuid().nullable(),
  recoveredCents: z.int().nullable(),
  closedOn: z.iso.date().nullable(),
  /** Required when it is lost. */
  closeReason: z.string().nullable(),
  /** Oldest first. The note of a message is the name of its template. */
  log: z.array(
    z.object({ id: z.uuid(), at: z.iso.datetime(), byId: z.uuid(), kind: z.enum(["call", "message"]), note: z.string() }),
  ),
});
export type FollowUp = z.infer<typeof followUpSchema>;

const auditValuesSchema = z.object({
  status: z.enum(["booked", "checked_in", "summary_ready", "draft", "approved", "sent"]).optional(),
  role: z.enum(ROLES).optional(),
  priceCents: z.int().optional(),
  depositCents: z.int().optional(),
  amountCents: z.int().optional(),
  durationMin: z.int().optional(),
  cancellationCutoffHours: z.int().optional(),
  licenseExpiresOn: z.iso.date().optional(),
});
export type AuditValues = z.infer<typeof auditValuesSchema>;

const auditEntrySchema = z.object({
  id: z.uuid(),
  at: z.iso.datetime(),
  actorId: z.uuid(),
  action: z.enum(["created", "updated", "invited", "checked_in", "approved", "sent", "refunded"]),
  entity: z.enum(["clinic", "service", "staff", "visit", "intake", "owner_summary", "payment"]),
  item: z.string(),
  before: auditValuesSchema.nullable(),
  after: auditValuesSchema.nullable(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

const patientSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  species: z.enum(SPECIES),
  breed: z.string(),
  sex: z.enum(["male", "female", "unknown"]),
  neutered: z.boolean().nullable(),
  bornOn: z.iso.date().nullable(),
  weightKg: z.number(),
  microchip: z.string().regex(/^\d{9,15}$/).nullable(),
  deceasedOn: z.iso.date().nullable(),
  /** Where the pet lives, which decides the rules for its care. */
  region: z.enum(LICENSE_REGIONS),
  owner: z.object({ fullName: z.string(), phone: z.e164(), email: z.email(), timezone: z.string() }),
  consents: z.array(
    z.object({
      kind: z.enum(["records_share", "telemedicine_terms", "ai_processing"]),
      grantedOn: z.iso.date(),
      revokedOn: z.iso.date().nullable(),
    }),
  ),
});
export type Patient = z.infer<typeof patientSchema>;

const recordItemSchema = z.object({
  id: z.uuid(),
  patientId: z.uuid(),
  kind: z.enum(["vaccine", "medicine", "problem", "procedure", "lab", "weight", "allergy"]),
  date: z.iso.date(),
  name: z.string(),
  detail: z.string(),
  /** Written by clinic staff, read from a file the owner uploaded, or typed by the owner. */
  source: z.enum(["clinic", "upload", "owner"]),
  /** When the owner confirmed it. Items from the clinic need no confirmation. */
  confirmedOn: z.iso.date().nullable(),
  /** The last day of a medicine. */
  endsOn: z.iso.date().nullable(),
  file: z.object({ name: z.string(), page: z.int(), quote: z.string() }).nullable(),
});
export type RecordItem = z.infer<typeof recordItemSchema>;

const ruleFields = {
  id: z.uuid(),
  country: z.enum(COUNTRIES),
  subdivision: z.enum(LICENSE_REGIONS).nullable(),
  effectiveFrom: z.iso.date(),
  effectiveTo: z.iso.date().nullable(),
  sourceName: z.string(),
  sourceUrl: z.url({ protocol: /^https$/ }),
  checkedOn: z.iso.date(),
};
const ruleSchema = z.discriminatedUnion("key", [
  z.object({
    ...ruleFields,
    key: z.enum([
      "virtual_vcpr_allowed",
      "new_patient_video_allowed",
      "exam_before_telemedicine",
      "remote_rx_allowed",
      "rx_until_in_person",
      "online_rx_sale_allowed",
    ]),
    value: z.boolean(),
  }),
  z.object({
    ...ruleFields,
    key: z.literal("vcpr_validity"),
    value: z.object({ inPersonMonths: z.int(), videoMonths: z.int() }),
  }),
  z.object({ ...ruleFields, key: z.enum(["rx_max_supply_days", "rx_max_refills"]), value: z.int() }),
  z.object({
    ...ruleFields,
    key: z.literal("in_person_drug_classes"),
    value: z.array(z.enum(DRUG_CLASSES)),
  }),
]);
export type Rule = z.infer<typeof ruleSchema>;

const intakeSummarySchema = z.object({
  presentingProblem: z.string(),
  duration: z.string(),
  keyHistory: z.array(z.string()),
  currentMeds: z.array(z.string()),
  allergies: z.array(z.string()),
  relevantItemIds: z.array(z.uuid()),
  missingInfo: z.array(z.string()),
  questionsForVet: z.array(z.string()),
  /** AI drafts it only for owners who agreed to that. */
  writtenBy: z.enum(["ai", "staff"]),
  /** Staff changed the draft of the AI. */
  isEdited: z.boolean(),
});
export type IntakeSummary = z.infer<typeof intakeSummarySchema>;

/** Its status is on the visit. */
const intakeSchema = z.object({
  visitId: z.uuid(),
  answers: z.object({
    problem: z.string(),
    since: z.string(),
    eating: z.string(),
    energy: z.string(),
    stomach: z.string(),
  }),
  summary: intakeSummarySchema.nullable(),
  approvedById: z.uuid().nullable(),
  approvedAt: z.iso.datetime().nullable(),
  /** What staff asked the owner to add, the oldest first. */
  requests: z.array(z.object({ question: z.string(), askedAt: z.iso.datetime(), askedById: z.uuid() })),
});
export type Intake = z.infer<typeof intakeSchema>;

const ownerSummarySchema = z.object({
  headline: z.string(),
  whatWeFound: z.string(),
  whatToDo: z.array(z.string()),
  watchFor: z.array(z.string()),
  nextSteps: z.array(z.string()),
});
export type OwnerSummary = z.infer<typeof ownerSummarySchema>;

const visitNoteSchema = z.object({
  visitId: z.uuid(),
  authorId: z.uuid(),
  body: z.string(),
  /** Its status is on the visit. */
  ownerSummary: ownerSummarySchema.nullable(),
  approvedById: z.uuid().nullable(),
  sentAt: z.iso.datetime().nullable(),
});
export type VisitNote = z.infer<typeof visitNoteSchema>;

const medicineSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  dose: z.string(),
  frequency: z.string(),
  durationDays: z.int(),
  refills: z.int(),
  drugClass: z.enum([...DRUG_CLASSES, "none"]),
});
export type Medicine = z.infer<typeof medicineSchema>;

const planSchema = z.object({
  visitId: z.uuid(),
  medicines: z.array(medicineSchema),
  nextCheckOn: z.iso.date().nullable(),
  watchFor: z.array(z.string()),
});
export type Plan = z.infer<typeof planSchema>;

const ruleDecisionSchema = z.object({
  visitId: z.uuid(),
  path: z.enum(VISIT_PATHS),
  maxSupplyDays: z.int(),
  maxRefills: z.int(),
  blockedDrugClasses: z.array(z.enum(DRUG_CLASSES)),
  reasons: z.array(
    z.enum(["vet_not_licensed", "vcpr_valid", "video_starts_vcpr", "rx_allowed", "no_rx_rule", "no_class_rule", "not_checked"]),
  ),
  ruleIds: z.array(z.uuid()),
  /** What a vet chose instead, each one stricter than the one before. */
  stricter: z.array(
    z.object({ path: z.enum(VISIT_PATHS), reason: z.string(), chosenById: z.uuid(), chosenAt: z.iso.datetime() }),
  ),
});
export type RuleDecision = z.infer<typeof ruleDecisionSchema>;

const paymentSchema = z.object({
  id: z.uuid(),
  visitId: z.uuid(),
  kind: z.enum(["charge", "refund"]),
  amountCents: z.int().positive(),
  currency: z.string().length(3),
  status: z.enum(STATUS.payment),
  at: z.iso.datetime(),
  /** Empty for a pay link the owner has not used yet. */
  card: z.object({ brand: z.enum(["visa", "mastercard", "amex", "discover"]), last4: z.string().regex(/^\d{4}$/) }).nullable(),
  /** The payment a refund gives back from. Empty for a payment. */
  chargeId: z.uuid().nullable(),
  /** Why staff refunded. Empty for a payment, and for a refund by the cancellation rule. */
  reason: z.string().nullable(),
  /** Who sent the link or gave the refund. Empty when no person did. */
  byId: z.uuid().nullable(),
});
export type Payment = z.infer<typeof paymentSchema>;

const vcprEventSchema = z.object({
  id: z.uuid(),
  patientId: z.uuid(),
  vetId: z.uuid(),
  kind: z.enum(["in_person_exam", "video_exam"]),
  occurredOn: z.iso.date(),
  /** Empty for an exam from before the clinic used the app. */
  visitId: z.uuid().nullable(),
});
export type VcprEvent = z.infer<typeof vcprEventSchema>;

const referralClinicSchema = z.object({ id: z.uuid(), name: z.string(), specialty: z.string(), email: z.email() });
export type ReferralClinic = z.infer<typeof referralClinicSchema>;

const referralSchema = z.object({
  id: z.uuid(),
  direction: z.enum(REFERRAL_DIRECTIONS),
  /** The other clinic: who gets our referral, or who sent us theirs. */
  clinic: z.object({ name: z.string(), email: z.email() }),
  /** Empty for a pet that is not our patient yet. */
  patientId: z.uuid().nullable(),
  visitId: z.uuid().nullable(),
  pet: z.object({ name: z.string(), species: z.enum(SPECIES), breed: z.string() }),
  ownerName: z.string(),
  reason: z.string(),
  urgency: z.enum(REFERRAL_URGENCIES),
  /** What went along, as it was on that day. */
  records: z.array(recordItemSchema.pick({ kind: true, name: true, date: true })),
  /** Every stage it reached, the oldest first. */
  history: z
    .array(
      z.object({
        status: z.enum(STATUS.referral),
        at: z.iso.datetime(),
        /** Empty when the other clinic did it through its link. */
        byId: z.uuid().nullable(),
        note: z.string(),
      }),
    )
    .min(1),
});
export type Referral = z.infer<typeof referralSchema>;

const messageSchema = z.object({
  id: z.uuid(),
  from: z.enum(["owner", "staff", "auto_reply"]),
  /** Who on the team wrote it. */
  staffId: z.uuid().nullable(),
  sentAt: z.iso.datetime(),
  body: z.string(),
  /** The address is empty for a photo that is only in storage. */
  photos: z.array(z.object({ name: z.string(), url: z.string().nullable() })),
});
export type Message = z.infer<typeof messageSchema>;

const threadSchema = z.object({
  id: z.uuid(),
  patientId: z.uuid(),
  petName: z.string(),
  ownerName: z.string(),
  visitId: z.uuid().nullable(),
  followUpId: z.uuid().nullable(),
  assigneeId: z.uuid().nullable(),
  /** When someone on the team last opened it. The team shares one inbox. */
  readAt: z.iso.datetime().nullable(),
  /** Oldest first. */
  messages: z.array(messageSchema).min(1),
});
export type Thread = z.infer<typeof threadSchema>;

const protocolSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  status: z.enum(STATUS.protocol),
  species: z.array(z.enum(SPECIES)).min(1),
  minAgeMonths: z.int().nullable(),
  maxAgeMonths: z.int().nullable(),
  trigger: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("after_vaccine"), vaccine: z.string(), days: z.int().positive() }),
    z.object({ kind: z.literal("after_visit"), serviceId: z.uuid(), days: z.int().positive() }),
    z.object({ kind: z.literal("every_days"), days: z.int().positive() }),
    z.object({ kind: z.literal("at_age"), months: z.int().positive() }),
  ]),
  channels: z.array(z.enum(CHANNELS)).min(1),
  templateId: z.uuid(),
  /** Empty until a vet approves it, and again after every change. */
  approvedById: z.uuid().nullable(),
  approvedAt: z.iso.datetime().nullable(),
  /** When "every N days" began to count. A change to something else, such as the name, keeps it. */
  countsFrom: z.iso.datetime().nullable(),
});
export type Protocol = z.infer<typeof protocolSchema>;

/** A reminder that was sent or skipped. Those to come follow from the active protocols. */
const reminderSchema = z.object({
  id: z.uuid(),
  protocolId: z.uuid(),
  patientId: z.uuid(),
  dueAt: z.iso.datetime(),
  status: z.enum(STATUS.reminder),
  skippedById: z.uuid().nullable(),
});
export type Reminder = z.infer<typeof reminderSchema>;

const notificationSchema = z.object({
  id: z.uuid(),
  staffId: z.uuid(),
  kind: z.enum(NOTIFICATION_KINDS),
  at: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
  /** The thread, visit, patient or protocol it is about, depending on its kind. */
  itemId: z.uuid().nullable(),
  /** The pet or protocol it names. */
  subject: z.string(),
});
export type Notification = z.infer<typeof notificationSchema>;

const importRunSchema = z.object({
  id: z.uuid(),
  fileName: z.string(),
  importedAt: z.iso.datetime(),
  importedById: z.uuid(),
  added: z.int(),
  skipped: z.int(),
  problems: z.array(z.object({ row: z.int(), field: z.enum([...IMPORT_FIELDS, "contact"]), value: z.string() })),
});
export type ImportRun = z.infer<typeof importRunSchema>;

const clinicPageSchema = z.object({
  intro: z.string(),
  photos: z.array(z.object({ url: z.string(), alt: z.string() })),
  questions: z.array(z.object({ question: z.string(), answer: z.string() })),
});
export type ClinicPage = z.infer<typeof clinicPageSchema>;

const subscriptionSchema = z.object({
  plan: z.enum(PLANS),
  status: z.enum(STATUS.subscription),
  trialEndsOn: z.iso.date(),
  currentPeriodEnd: z.iso.date(),
  /** The day the oldest open payment failed. Empty when everything is paid. */
  pastDueSince: z.iso.date().nullable(),
});
export type Subscription = z.infer<typeof subscriptionSchema>;

const reportDataSchema = z.object({
  firstDay: z.iso.date(),
  /** One row for each day, vet and kind of visit. Only visits whose time has passed. */
  visits: z.array(
    z.object({
      date: z.iso.date(),
      vetId: z.uuid(),
      mode: z.enum(SERVICE_MODES),
      completed: z.int(),
      noShow: z.int(),
      cancelled: z.int(),
      intakesApproved: z.int(),
      /** Approved without a change to the draft. */
      intakesAsDrafted: z.int(),
      /** Days from booking to visit, one number for each completed visit. */
      leadDays: z.array(z.int()),
    }),
  ),
  /** One row for each day that has any. */
  outreach: z.array(
    z.object({
      date: z.iso.date(),
      remindersSent: z.int(),
      /** Of those, how many led to a booking for that pet within 14 days. */
      remindersBooked: z.int(),
      careWonBackCount: z.int(),
      careWonBackCents: z.int(),
    }),
  ),
});
export type ReportData = z.infer<typeof reportDataSchema>;

export async function getClinic() {
  return clinicSchema.parse(clinicJson);
}

export async function getServices() {
  return z.array(serviceSchema).parse(servicesJson);
}

export async function getTemplates() {
  return z.array(templateSchema).parse(templatesJson);
}

/** Only pets whose owner shares their records with this clinic. */
export async function getPatients() {
  return z
    .array(patientSchema)
    .parse(patientsJson)
    .filter(({ consents }) => consents.some(({ kind, revokedOn }) => kind === "records_share" && revokedOn === null))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getPatient(id: string | undefined) {
  return (await getPatients()).find((patient) => patient.id === id);
}

/** The records of every patient. A screen about one patient asks for getPatientRecord. */
export async function getRecords() {
  return z.array(recordItemSchema).parse(recordsJson);
}

export async function getPatientRecord(patientId: string) {
  return (await getRecords()).filter((item) => item.patientId === patientId);
}

export async function getRules() {
  return z.array(ruleSchema).parse(rulesJson);
}

/** Newest first. */
export async function getImports() {
  return z.array(importRunSchema).parse(importsJson).sort((a, b) => b.importedAt.localeCompare(a.importedAt));
}

/** Newest first. */
export async function getAuditLog() {
  return z.array(auditEntrySchema).parse(auditLogJson).sort((a, b) => b.at.localeCompare(a.at));
}

export async function getStaffMembers() {
  return z.array(staffMemberSchema).parse(staffJson);
}

/** The vets, as filters and forms list them. */
export async function getVets() {
  const staff = await getStaffMembers();
  return staff.filter(({ role }) => role === "vet").map(({ id, fullName }) => ({ id, name: fullName }));
}

export async function getInvite(token: string) {
  const invite = z.array(inviteSchema).parse(invitesJson).find((item) => item.token === token);
  if (!invite) return null;
  const members = await getStaffMembers();
  const staff = members.find(({ id }) => id === invite.staffId);
  const invitedBy = members.find(({ id }) => id === invite.invitedById);
  if (!staff || !invitedBy) throw new Error("A demo invite names a staff member who does not exist");
  return { status: invite.status, staff, invitedBy };
}

export async function getTwoStepSetup() {
  return twoStepSchema.parse(twoStepJson);
}

/** Say which visits a screen needs: a clinic adds about 1,000 every month. */
export async function getVisits({
  ids,
  patientIds,
  statuses,
  endsAfter,
}: { ids?: (string | null)[]; patientIds?: string[]; statuses?: Visit["status"][]; endsAfter?: string } = {}) {
  return z
    .array(visitSchema)
    .parse(visitsJson)
    .filter(
      ({ id, patientId, status, endsAt }) =>
        (!ids || ids.includes(id)) &&
        (!patientIds || patientIds.includes(patientId)) &&
        (!statuses || statuses.includes(status)) &&
        (!endsAfter || Date.parse(endsAt) > Date.parse(endsAfter)),
    );
}

export async function getVisit(id: string | undefined) {
  return id === undefined ? undefined : (await getVisits({ ids: [id] })).at(0);
}

/** What Today shows: the visits of the day, and older ones whose owner still waits for the summary. */
export async function getTodayVisits() {
  const [{ now, timezone }, visits] = await Promise.all([getClinic(), getVisits()]);
  return visits.filter((visit) => isForToday(visit, dateInZone(now, timezone), timezone));
}

export async function getAvailability() {
  return z.array(availabilityRuleSchema).parse(availabilityJson);
}

export async function getTimeOff() {
  return z.array(timeOffSchema).parse(timeOffJson);
}

export async function getIntakes() {
  return z.array(intakeSchema).parse(intakesJson);
}

export async function getVisitNotes() {
  return z.array(visitNoteSchema).parse(visitNotesJson);
}

export async function getPlans() {
  return z.array(planSchema).parse(plansJson);
}

/** One for every video visit. A visit in the clinic needs none. */
export async function getRuleDecisions() {
  return z.array(ruleDecisionSchema).parse(ruleDecisionsJson);
}

/** Everything staff wrote about one visit. */
export async function getVisitFile(id: string) {
  const ofVisit = <Part extends { visitId: string }>(parts: Part[]) => parts.find(({ visitId }) => visitId === id) ?? null;
  const [intakes, notes, plans, decisions] = await Promise.all([getIntakes(), getVisitNotes(), getPlans(), getRuleDecisions()]);
  return { intake: ofVisit(intakes), note: ofVisit(notes), plan: ofVisit(plans), decision: ofVisit(decisions) };
}

/** Oldest first. */
export async function getPayments(visitId: string) {
  return z
    .array(paymentSchema)
    .parse(paymentsJson)
    .filter((payment) => payment.visitId === visitId)
    .sort((a, b) => a.at.localeCompare(b.at));
}

export async function getVcprEvents() {
  return z.array(vcprEventSchema).parse(vcprEventsJson);
}

export async function getReferrals() {
  return z.array(referralSchema).parse(referralsJson);
}

/** Clinics this one refers pets to. */
export async function getReferralClinics() {
  return z.array(referralClinicSchema).parse(referralClinicsJson);
}

export async function getEstimates() {
  return z.array(estimateSchema).parse(estimatesJson);
}

export async function getFollowUps() {
  return z.array(followUpSchema).parse(followUpsJson);
}

/** Only for pets whose owner shares their records with this clinic. */
export async function getThreads() {
  const patients = await getPatients();
  return z
    .array(threadSchema)
    .parse(threadsJson)
    .filter(({ patientId }) => patients.some(({ id }) => id === patientId));
}

export async function getProtocols() {
  return z.array(protocolSchema).parse(reminderProtocolsJson);
}

export async function getReminders() {
  return z.array(reminderSchema).parse(remindersJson);
}

/** Newest first. */
export async function getNotifications(staffId: string) {
  return z
    .array(notificationSchema)
    .parse(notificationsJson)
    .filter((notification) => notification.staffId === staffId)
    .sort((a, b) => b.at.localeCompare(a.at));
}

export async function getClinicPage() {
  return clinicPageSchema.parse(clinicPageJson);
}

/** Every state the demo can show. Only getSubscription() in lib/auth/session.ts should call this. */
export async function getDemoSubscriptions() {
  return z.record(z.enum(DEMO_PLANS), subscriptionSchema).parse(subscriptionJson);
}

export async function getReportData() {
  return reportDataSchema.parse(reportsJson);
}
