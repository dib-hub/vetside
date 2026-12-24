import { STATUS } from "@repo/core";
import { z } from "zod";
import auditLogJson from "@/data/clinic/audit-log.json";
import clinicJson from "@/data/clinic/clinic.json";
import invitesJson from "@/data/clinic/invites.json";
import metricsJson from "@/data/clinic/metrics.json";
import servicesJson from "@/data/clinic/services.json";
import staffJson from "@/data/clinic/staff.json";
import templatesJson from "@/data/clinic/templates.json";
import twoStepJson from "@/data/clinic/two-step.json";
import visitsJson from "@/data/clinic/visits.json";
import { ROLES } from "@/lib/auth/roles";
import { COUNTRIES, LICENSE_REGIONS } from "./regions";
import { COLLECT, CREDENTIALS, LANGUAGES, LATE_CANCEL_REFUNDS, SERVICE_MODES, SPECIES } from "./setup-schemas";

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
    pagePublished: z.boolean(),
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
  mode: z.enum(["video", "in_person"]),
  status: z.enum(STATUS.visit),
  intakeStatus: z.enum(STATUS.intake),
  ownerSummaryStatus: z.enum(STATUS.ownerSummary).nullable(),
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

const metricsSchema = z.object({
  careWonBack: z.object({ amountCents: z.int(), currency: z.string().length(3) }),
  noShowRate: z.number(),
  videoCompletion: z.number(),
  intakeApprovedAsDrafted: z.number(),
  reminderConversion: z.number(),
  followUpsDueToday: z.int(),
  unreadMessages: z.int(),
});
export type TodayMetrics = z.infer<typeof metricsSchema>;

const templateSchema = z.object({
  id: z.uuid(),
  kind: z.enum(["email", "follow_up", "reminder"]),
  locale: z.string(),
  name: z.string(),
  subject: z.string(),
  body: z.string(),
});
export type Template = z.infer<typeof templateSchema>;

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

export async function getClinic() {
  return clinicSchema.parse(clinicJson);
}

export async function getServices() {
  return z.array(serviceSchema).parse(servicesJson);
}

export async function getTemplates() {
  return z.array(templateSchema).parse(templatesJson);
}

/** Newest first. */
export async function getAuditLog() {
  return z.array(auditEntrySchema).parse(auditLogJson).sort((a, b) => b.at.localeCompare(a.at));
}

export async function getStaffMembers() {
  return z.array(staffMemberSchema).parse(staffJson);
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

export async function getTodayVisits() {
  return z.array(visitSchema).parse(visitsJson);
}

export async function getTodayMetrics() {
  return metricsSchema.parse(metricsJson);
}
