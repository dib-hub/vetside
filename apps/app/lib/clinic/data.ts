import { STATUS } from "@repo/core";
import { z } from "zod";
import clinicJson from "@/data/clinic/clinic.json";
import invitesJson from "@/data/clinic/invites.json";
import metricsJson from "@/data/clinic/metrics.json";
import staffJson from "@/data/clinic/staff.json";
import twoStepJson from "@/data/clinic/two-step.json";
import visitsJson from "@/data/clinic/visits.json";
import { ROLES } from "@/lib/auth/roles";

// The only file that reads the dummy JSON. The backend replaces these function bodies; screens stay as they are.

const clinicSchema = z.object({
  name: z.string(),
  timezone: z.string(),
  now: z.iso.datetime(),
  locations: z.array(z.object({ id: z.uuid(), name: z.string() })),
});

const staffMemberSchema = z.object({
  id: z.uuid(),
  fullName: z.string(),
  role: z.enum(ROLES),
  email: z.email(),
  twoStepSetUp: z.boolean(),
});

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
    species: z.enum(["dog", "cat", "rabbit", "bird", "reptile", "small_mammal", "other"]),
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

export async function getClinic() {
  return clinicSchema.parse(clinicJson);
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
