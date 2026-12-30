import { z } from "zod";
import { ROLES } from "@/lib/auth/roles";
import { emailSchema } from "@/lib/auth/schemas";
import type messages from "@/messages/en-US.json";
import { toCents } from "./money";
import { MAX_MESSAGE } from "./messages";
import { CHANNELS, NOTIFICATION_KINDS } from "./notifications";
import { toE164 } from "./phone";
import { REFERRAL_URGENCIES } from "./referrals";
import { COUNTRIES, LICENSE_REGIONS, subdivisionsOf } from "./regions";
import { hasOnlyKnownFields } from "./template";
import { DRUG_CLASSES, VISIT_PATHS, planProblems, type PrescribingLimits } from "./visit-path";

// One schema per form, shared by the form and, later, its server action.
// Every message is a key under "setup.errors"; errorKey() makes a wrong key a type error.
export type SetupError = keyof typeof messages.setup.errors;
const errorKey = (key: SetupError): string => key;

const text = (max: number, key: SetupError) => z.string().trim().min(1, errorKey(key)).max(max, errorKey("tooLong"));
const wholeNumber = (min: number, max: number, key: SetupError) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, errorKey(key))
    .transform(Number)
    .pipe(z.number().min(min, errorKey(key)).max(max, errorKey(key)));
const phone = z.string().transform((value, ctx) => {
  const number = toE164(value);
  if (number) return number;
  ctx.addIssue({ code: "custom", message: errorKey("phone") });
  return z.NEVER;
});
const cents = z.string().transform((value, ctx) => {
  const amount = toCents(value);
  if (amount !== null) return amount;
  ctx.addIssue({ code: "custom", message: errorKey("amount") });
  return z.NEVER;
});
const email = z.string().transform((value, ctx) => {
  const address = emailSchema.safeParse(value);
  if (address.success) return address.data;
  ctx.addIssue({ code: "custom", message: errorKey("email") });
  return z.NEVER;
});

export const clinicProfileSchema = z
  .object({
    name: text(100, "clinicName"),
    slug: z.string().trim().regex(/^(?=.{3,50}$)[a-z0-9]+(-[a-z0-9]+)*$/, errorKey("slug")),
    country: z.enum(COUNTRIES),
    subdivision: z.string(),
    timezone: z.string().min(1, errorKey("timezone")),
    phone,
    email,
  })
  .refine(({ country, subdivision }) => subdivisionsOf(country).length === 0 || subdivisionsOf(country).some((code) => code === subdivision), {
    path: ["subdivision"],
    error: errorKey("subdivision"),
    // Runs even when another field is wrong, so every problem shows at once.
    when: () => true,
  });

export const dayHoursSchema = z
  .object({ isOpen: z.boolean(), from: z.string(), to: z.string() })
  .refine(({ isOpen, from, to }) => !isOpen || (from !== "" && to !== "" && from < to), {
    path: ["to"],
    error: errorKey("hours"),
  });

export const locationsSchema = z.object({
  locations: z
    .array(
      z.object({
        id: z.uuid(),
        name: text(60, "locationName"),
        address: text(200, "address"),
        phone,
        hours: z.array(dayHoursSchema).length(7),
      }),
    )
    .min(1, errorKey("noLocations")),
});

export const SERVICE_MODES = ["video", "in_person"] as const;
export const AVAILABILITY_MODES = ["any", ...SERVICE_MODES] as const;

export const servicesSchema = z.object({
  services: z
    .array(
      z
        .object({
          id: z.uuid(),
          name: text(60, "serviceName"),
          mode: z.enum(SERVICE_MODES),
          durationMin: wholeNumber(5, 240, "duration"),
          priceCents: cents,
          depositCents: cents,
          bufferMin: wholeNumber(0, 120, "buffer"),
        })
        .refine(({ priceCents, depositCents }) => depositCents <= priceCents, {
          path: ["depositCents"],
          error: errorKey("deposit"),
        }),
    )
    .min(1, errorKey("noServices")),
});

export const COLLECT = ["at_booking", "after_visit"] as const;
export const LATE_CANCEL_REFUNDS = ["keep_deposit", "none", "full"] as const;

export const paymentsSchema = z.object({
  collect: z.enum(COLLECT),
  cancellationCutoffHours: wholeNumber(0, 168, "cutoff"),
  lateCancelRefund: z.enum(LATE_CANCEL_REFUNDS),
  paymentPlanLinks: z.array(
    z.object({ name: text(60, "linkName"), url: z.url({ protocol: /^https$/, error: errorKey("link") }) }),
  ),
});

export const erPartnerSchema = z.object({ name: text(100, "erName"), phone, address: text(200, "address") });

const licensesSchema = z
  .array(
    z.object({
      region: z.string().pipe(z.enum(LICENSE_REGIONS, errorKey("region"))),
      number: text(40, "licenseNumber"),
      expiresOn: z.iso.date({ error: errorKey("licenseExpiry") }),
    }),
  )
  .superRefine((licenses, ctx) => {
    licenses.forEach(({ region }, index) => {
      if (licenses.findIndex((license) => license.region === region) < index) {
        ctx.addIssue({ code: "custom", path: [index, "region"], message: errorKey("sameRegion") });
      }
    });
  });

export const CREDENTIALS = ["DVM", "RVT", "VN"] as const;
export const SPECIES = ["dog", "cat", "rabbit", "bird", "reptile", "small_mammal", "other"] as const;
export const LANGUAGES = ["en", "es", "fr", "de", "nl", "pt", "cs", "da", "zh", "vi", "ko", "tl", "ar", "hi"] as const;

export const staffProfileSchema = z.object({
  fullName: text(100, "fullName"),
  role: z.enum(ROLES),
  credentials: z.enum([...CREDENTIALS, ""]),
  licenses: licensesSchema,
  species: z.array(z.enum(SPECIES)),
  languages: z.array(z.enum(LANGUAGES)),
  bio: z.string().trim().max(2000, errorKey("tooLong")),
  showOnPage: z.boolean(),
});

export const staffInviteSchema = z.object({ email, role: z.enum(ROLES), licenses: licensesSchema });

const column = z.string();
const requiredColumn = z.string().min(1, errorKey("column"));

/** Which CSV column holds what: the column's position, or empty when the file does not have it. */
export const importMappingSchema = z
  .object({
    ownerName: requiredColumn,
    ownerLastName: column,
    email: column,
    phone: column,
    petName: requiredColumn,
    species: requiredColumn,
    breed: column,
    sex: column,
    bornOn: column,
    weight: column,
    microchip: column,
    dateOrder: z.enum(["mdy", "dmy"]),
    weightUnit: z.enum(["kg", "lb"]),
  })
  .superRefine((mapping, ctx) => {
    if (!mapping.email && !mapping.phone) {
      ctx.addIssue({ code: "custom", path: ["email"], message: errorKey("contactColumn") });
    }
    const chosen = Object.entries(mapping).filter(([, value]) => /^\d+$/.test(value));
    chosen.forEach(([field, position], index) => {
      if (chosen.findIndex(([, other]) => other === position) < index) {
        ctx.addIssue({ code: "custom", path: [field], message: errorKey("sameColumn") });
      }
    });
  });
export type ImportMapping = z.infer<typeof importMappingSchema>;

const templateText = (max: number, key: SetupError) =>
  text(max, key).refine(hasOnlyKnownFields, errorKey("templateField"));

export const templateSchema = z.object({ subject: templateText(150, "subject"), body: templateText(2000, "body") });

/** A message in the console has no subject. */
export const messageTemplateSchema = templateSchema.extend({ subject: z.string() });

const ageMonths = z
  .string()
  .trim()
  .regex(/^\d{0,3}$/, errorKey("ageMonths"))
  .transform((value) => (value ? Number(value) : null));
const days = wholeNumber(1, 1825, "protocolDays");
const audience = {
  species: z.array(z.enum(SPECIES)).min(1, errorKey("protocolSpecies")),
  minAgeMonths: ageMonths,
  maxAgeMonths: ageMonths,
  trigger: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("after_vaccine"), vaccine: z.string().min(1, errorKey("vaccine")), days }),
    z.object({ kind: z.literal("after_visit"), serviceId: z.uuid(errorKey("service")), days }),
    z.object({ kind: z.literal("every_days"), days }),
    z.object({ kind: z.literal("at_age"), months: wholeNumber(1, 999, "ageMonths") }),
  ]),
};

/** The part of a protocol that decides who gets it, which the preview needs. */
export const protocolAudienceSchema = z.object(audience);

export const protocolFormSchema = z
  .object({
    name: text(100, "protocolName"),
    ...audience,
    channels: z.array(z.enum(CHANNELS)).min(1, errorKey("channel")),
    templateId: z.uuid(errorKey("reminderTemplate")),
  })
  .refine(
    ({ minAgeMonths, maxAgeMonths }) => minAgeMonths === null || maxAgeMonths === null || minAgeMonths <= maxAgeMonths,
    { path: ["maxAgeMonths"], error: errorKey("ageRange") },
  );

export const notificationChannelsSchema = z.object({
  channels: z.partialRecord(z.enum(NOTIFICATION_KINDS), z.array(z.enum(CHANNELS))),
});

export const messageBodySchema = z.string().trim().max(MAX_MESSAGE, errorKey("tooLong"));

export const clinicPageSchema = z.object({
  intro: text(1000, "intro"),
  photos: z.array(z.object({ url: z.string().min(1, errorKey("photo")), alt: text(150, "photoAbout") })),
  questions: z.array(z.object({ question: text(200, "faqQuestion"), answer: text(1000, "faqAnswer") })),
});

/** A day the clinic can plan for. A year that is half typed, such as 0202, is not one. */
export const daySchema = z.iso.date(errorKey("date")).startsWith("20", errorKey("date"));

const isLater = (from: string, to: string) => from !== "" && to !== "" && from < to;

export const availabilitySchema = z.object({
  /** Monday first. */
  days: z
    .array(
      z.object({
        hours: z
          .array(
            z
              .object({
                id: z.uuid(),
                from: z.string(),
                to: z.string(),
                mode: z.enum(AVAILABILITY_MODES),
                locationId: z.uuid(errorKey("noLocations")),
              })
              .refine(({ from, to }) => isLater(from, to), { path: ["to"], error: errorKey("endTime") }),
          )
          .superRefine((hours, ctx) => {
            hours.forEach(({ from, to }, index) => {
              if (hours.slice(0, index).some((other) => from < other.to && other.from < to)) {
                ctx.addIssue({ code: "custom", path: [index, "from"], message: errorKey("sameHours") });
              }
            });
          }),
      }),
    )
    .length(7),
});

export const bookingLimitsSchema = z.object({
  minNoticeHours: wholeNumber(0, 168, "cutoff"),
  maxDaysAhead: wholeNumber(1, 365, "daysAhead"),
});

export const referralOverdueSchema = z.object({ referralOverdueDays: wholeNumber(1, 90, "overdueDays") });

/** Chosen instead of a clinic from the list. */
export const OTHER_CLINIC = "other";

export const referralFormSchema = z
  .object({
    clinicId: z.string(errorKey("referralClinic")).min(1, errorKey("referralClinic")),
    clinicName: z.string().trim().max(100, errorKey("tooLong")),
    email: z.string().trim().toLowerCase(),
    reason: text(2000, "referralReason"),
    urgency: z.enum(REFERRAL_URGENCIES, errorKey("urgency")),
    recordIds: z.array(z.uuid()),
  })
  // Both run even when something else is missing, so every problem shows at once.
  .refine(({ clinicId, clinicName }) => clinicId !== OTHER_CLINIC || clinicName !== "", {
    path: ["clinicName"],
    error: errorKey("clinicName"),
    when: () => true,
  })
  .refine(({ clinicId, email: address }) => clinicId !== OTHER_CLINIC || emailSchema.safeParse(address).success, {
    path: ["email"],
    error: errorKey("email"),
    when: () => true,
  });

export const stageNoteSchema = (isRequired: boolean) =>
  z.object({ note: isRequired ? text(2000, "stageNote") : z.string().trim().max(2000, errorKey("tooLong")) });

export const bookingSchema = z.object({
  patientId: z.uuid(errorKey("patient")),
  serviceId: z.uuid(errorKey("service")),
  vetId: z.uuid(errorKey("vet")),
  date: daySchema,
  time: z.string().min(1, errorKey("time")),
  reason: text(2000, "reason"),
});

export const blockTimeSchema = z
  .object({
    vetId: z.uuid(errorKey("vet")),
    firstDay: daySchema,
    lastDay: daySchema,
    isAllDay: z.boolean(),
    from: z.string(),
    to: z.string(),
    reason: z.string().trim().max(200, errorKey("tooLong")),
  })
  .refine(({ firstDay, lastDay }) => firstDay <= lastDay, { path: ["lastDay"], error: errorKey("lastDay") })
  .refine(
    ({ isAllDay, firstDay, lastDay, from, to }) =>
      isAllDay || (from !== "" && to !== "" && `${firstDay} ${from}` < `${lastDay} ${to}`),
    { path: ["to"], error: errorKey("endTime") },
  );

/** A list that is typed with one item on each line. */
const lines = z
  .string()
  .max(2000, errorKey("tooLong"))
  .transform((value) => value.split("\n").flatMap((line) => line.trim() || []));

export const intakeSummarySchema = z.object({
  presentingProblem: text(500, "presentingProblem"),
  duration: text(100, "howLong"),
  keyHistory: lines,
  currentMeds: lines,
  allergies: lines,
  relevantItemIds: z.array(z.uuid()),
  missingInfo: lines,
  questionsForVet: lines,
});

export const askOwnerSchema = z.object({ question: text(2000, "question") });

export const stricterPathSchema = z.object({
  path: z.enum(VISIT_PATHS, errorKey("path")),
  reason: text(500, "pathReason"),
});

/** A refund of everything that is left or a part of it, in cents. */
export const refundSchemaFor = (leftCents: number) =>
  z
    .object({ size: z.enum(["full", "part"]), amount: z.string(), reason: text(300, "refundReason") })
    .refine(
      ({ size, amount }) => {
        const amountCents = size === "full" ? leftCents : (toCents(amount) ?? 0);
        return amountCents > 0 && amountCents <= leftCents;
      },
      // Runs even when the reason is missing, so every problem shows at once.
      { path: ["amount"], error: errorKey("refundAmount"), when: () => true },
    )
    .transform(({ size, amount, reason }) => ({
      amountCents: size === "full" ? leftCents : (toCents(amount) ?? 0),
      reason,
    }));

export const MEDICINE_CLASSES = [...DRUG_CLASSES, "none"] as const;

/** The plan of one visit, held to what the rules allow for it. */
export const planSchemaFor = (limits: PrescribingLimits, visitDate: string) =>
  z
    .object({
      medicines: z.array(
        z.object({
          id: z.uuid(),
          name: text(100, "medicineName"),
          dose: text(200, "dose"),
          frequency: text(100, "frequency"),
          durationDays: wholeNumber(1, 365, "supplyDays"),
          refills: wholeNumber(0, 12, "refills"),
          drugClass: z.string().pipe(z.enum(MEDICINE_CLASSES, errorKey("drugClass"))),
        }),
      ),
      nextCheckOn: z.literal("").or(daySchema.refine((day) => day > visitDate, errorKey("nextCheck"))),
      watchFor: lines,
    })
    .superRefine(({ medicines }, ctx) => {
      for (const { index, field, error } of planProblems(medicines, limits)) {
        ctx.addIssue({ code: "custom", path: ["medicines", index, field], message: errorKey(error) });
      }
    });

export const ownerSummarySchema = z.object({
  headline: text(150, "headline"),
  whatWeFound: text(2000, "whatWeFound"),
  whatToDo: lines,
  watchFor: lines,
  nextSteps: lines,
});

export const estimateSchema = z
  .object({
    lines: z
      .array(
        z.object({
          id: z.uuid(),
          description: text(150, "lineDescription"),
          quantity: wholeNumber(1, 99, "quantity"),
          price: z
            .string()
            .transform((value) => toCents(value) ?? 0)
            .pipe(z.number().min(1, errorKey("linePrice")).max(10_000_000, errorKey("linePrice"))),
        }),
      )
      .min(1, errorKey("noLines")),
    deposit: z
      .string()
      .transform((value) => value.trim() || "0")
      .pipe(cents),
  })
  .refine(({ lines, deposit }) => deposit <= lines.reduce((total, { quantity, price }) => total + quantity * price, 0), {
    path: ["deposit"],
    error: errorKey("depositOverTotal"),
  });

/** The day of the next step. With a booked visit there is none, because the visit is the next step. */
const nextStep = (today: string, hasVisit: boolean, current: string | null = null) =>
  hasVisit
    ? z.string().transform(() => null)
    : daySchema.refine((day) => day >= today || day === current, errorKey("nextAction"));

export const followUpCallSchema = (today: string, hasVisit: boolean) =>
  z.object({ note: text(500, "callNote"), nextActionOn: nextStep(today, hasVisit) });

export const followUpMessageSchema = (today: string, hasVisit: boolean) =>
  z.object({
    templateId: z.string().min(1, errorKey("followUpTemplate")),
    hasPlanLinks: z.boolean(),
    nextActionOn: nextStep(today, hasVisit),
  });

/** A late follow-up may keep its day, so someone else can take it over. */
export const followUpChangeSchema = (today: string, hasVisit: boolean, current: string | null) =>
  z.object({
    assigneeId: z.string().transform((id) => id || null),
    nextActionOn: nextStep(today, hasVisit, current),
  });

export const followUpLinkSchema = z.object({ visitId: z.string().min(1, errorKey("followUpVisit")) });

export const followUpCloseSchema = z.object({ closeReason: text(500, "closeReason") });
