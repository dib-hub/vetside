import { z } from "zod";
import { LOCALES, RECORD_ITEM_KINDS, SPECIES } from "../index";
import { key, type ValidationKey } from "../validation";
import { birthDateFromAge, DAY, MAX_MESSAGE_PHOTOS, toE164, toKg, weightInKg } from "./logic";
import { REGIONS } from "./places";

// One schema per shape, used by the form and the server action.

const optional = (max = 2000) =>
  z.string().trim().max(max, key("too_long")).transform((s) => s || null);

const phone = z
  .string()
  .trim()
  .refine((s) => !s || /^\+[1-9]\d{7,14}$/.test(toE164(s) ?? ""), key("phone"))
  .transform((s) => (s ? toE164(s) : null));

export const email = z.string().trim().toLowerCase().pipe(z.email(key("email")));

export const petSchema = z
  .object({
    name: z.string().trim().min(1, key("required")).max(40, key("pet_name")),
    species: z.enum(SPECIES, key("required")),
    breed: optional(80),
    sex: z.enum(["male", "female", "unknown"]),
    neutered: z.enum(["yes", "no", "unknown"]),
    birth: z.enum(["date", "age"]),
    dob: z.string(),
    age_years: z.string(),
    age_months: z.string(),
    weight: z.string().trim(),
    weight_unit: z.enum(["kg", "lb"]),
    microchip: z.string().trim().refine((s) => !s || /^\d{9,15}$/.test(s), key("microchip")),
  })
  .transform((v, ctx) => {
    const now = Date.now();
    const fail = (path: string, message: ValidationKey) => {
      ctx.addIssue({ code: "custom", path: [path], message });
      return z.NEVER;
    };

    let dob: string | null = v.dob || null;
    if (v.birth === "age") {
      const years = Number(v.age_years || 0);
      const months = Number(v.age_months || 0);
      if (!Number.isInteger(years) || !Number.isInteger(months) || years < 0 || months < 0 || months > 11)
        return fail("age_years", "age");
      dob = v.age_years || v.age_months ? birthDateFromAge(years, months, now) : null;
    }
    if (dob) {
      const born = Date.parse(dob);
      if (Number.isNaN(born) || born > now || born < now - 40 * 365.25 * DAY)
        return fail(v.birth === "age" ? "age_years" : "dob", "dob");
    }

    const weight_kg = v.weight ? toKg(Number(v.weight), v.weight_unit) : null;
    if (weight_kg !== null && !(weight_kg > 0 && weight_kg < 150)) return fail("weight", "weight");

    return {
      name: v.name,
      species: v.species,
      breed: v.breed,
      sex: v.sex,
      neutered: v.neutered === "unknown" ? null : v.neutered === "yes",
      dob,
      weight_kg,
      microchip: v.microchip || null,
    };
  });

const place = { country: z.string().length(2, key("required")), subdivision: z.string() };
/** The rules engine needs the state or province wherever a country has them. */
const hasRegion = (v: { country: string; subdivision: string }) => !REGIONS[v.country] || REGIONS[v.country].some((r) => r.code === v.subdivision);
const regionProblem = { path: ["subdivision"], message: key("required") };
const withRegion = <T extends { country: string; subdivision: string }>(v: T) => ({ ...v, subdivision: REGIONS[v.country] ? v.subdivision : null });

export const locationSchema = z
  .object({ full_name: z.string().trim().min(1, key("required")).max(100, key("too_long")), ...place })
  .refine(hasRegion, regionProblem)
  .transform(withRegion);

/** Comes from the browser, not from a form. A zone this server doesn't know would break every date the owner sees, so it becomes UTC. */
export const timezoneSchema = z.string().max(60).transform((timeZone) => {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone }).resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
});

export const householdSchema = z.object({
  household_name: z.string().trim().min(1, key("required")).max(60, key("too_long")),
});

export const profileSchema = z
  .object({
    full_name: z.string().trim().min(1, key("required")).max(100, key("too_long")),
    email,
    phone,
    address: optional(300),
    ...place,
    emergency_contact: optional(200),
    weight_unit: z.enum(["kg", "lb"]),
    locale: z.enum(LOCALES),
    timezone: timezoneSchema,
  })
  .refine(hasRegion, regionProblem)
  .transform(withRegion);

/** A day is checked in UTC, so tomorrow is allowed: somewhere it is already that day. */
const upToTomorrow = (date: string) => Date.parse(date) <= Date.now() + DAY;

export const itemSchema = z.object({
  kind: z.enum(RECORD_ITEM_KINDS, key("required")),
  name: z.string().trim().min(1, key("required")).max(120, key("too_long")),
  date: z.iso.date(key("date")).refine((d) => upToTomorrow(d) && Date.parse(d) >= Date.now() - 40 * 365.25 * DAY, key("dob")),
  value: z.string().trim().max(60, key("too_long")),
  unit: z.string().trim().max(20, key("too_long")),
  dose: z.string().trim().max(60, key("too_long")),
  frequency: z.string().trim().max(60, key("too_long")),
  /** Medicines only: the day it was stopped. Empty while it is still given. */
  ended_on: z.union([z.literal(""), z.iso.date(key("date"))]).optional(),
}).superRefine((item, ctx) => {
  if (item.kind === "medicine" && item.ended_on) {
    if (!upToTomorrow(item.ended_on)) ctx.addIssue({ code: "custom", path: ["ended_on"], message: key("not_future") });
    else if (item.ended_on < item.date) ctx.addIssue({ code: "custom", path: ["ended_on"], message: key("after_start") });
  }
  if (item.kind !== "weight") return;
  // Weights are charted in kilograms, so the number and the unit both have to be clear.
  if (weightInKg({ value: "1", unit: item.unit }) === null) ctx.addIssue({ code: "custom", path: ["unit"], message: key("required") });
  else if (weightInKg(item) === null) ctx.addIssue({ code: "custom", path: ["value"], message: key("weight") });
});

export const careCardSchema = z.object({
  feeding: z.string().trim().max(2000, key("too_long")),
  medicines: z.string().trim().max(2000, key("too_long")),
  behaviour: z.string().trim().max(2000, key("too_long")),
  contacts: z.string().trim().max(2000, key("too_long")),
});

export const insuranceSchema = z.object({
  provider: z.string().trim().min(1, key("required")).max(80, key("too_long")),
  policy_number: z.string().trim().min(1, key("required")).max(60, key("too_long")),
});

const access = { role: z.enum(["co_owner", "sitter"]), expires_at: z.string() };
/** Only refuses days that are over everywhere. The service knows the owner's time zone and checks the exact moment. */
const hasLastDay = (v: { role: string; expires_at: string }) => v.role !== "sitter" || (z.iso.date().safeParse(v.expires_at).success && Date.parse(v.expires_at) + 1.5 * DAY > Date.now());
const lastDayProblem = { path: ["expires_at"], message: key("future_date") };
/** What a member may do, and a sitter's last day. */
export const accessSchema = z.object(access).refine(hasLastDay, lastDayProblem);
export const inviteSchema = z.object({ email, ...access }).refine(hasLastDay, lastDayProblem);

// shortcut: photos travel inside the form as small JPEGs, swap for a storage path once uploads exist
export const photo = z.string().startsWith("data:image/jpeg;base64,").max(500_000).nullable();

// Symptom check-in: fixed questions with fixed answers (spec page 4).
export const PROBLEMS = ["stomach", "skin", "limping", "breathing", "eyes_ears", "teeth", "behaviour", "injury", "other"] as const;
export const SINCE = ["today", "yesterday", "few_days", "week", "longer"] as const;
export const AMOUNTS = ["normal", "less", "none"] as const;
export const VOMITING_COUNTS = ["none", "one_two", "three_five", "six_plus"] as const;

export const checkInSchema = z.object({
  pet_id: z.uuid(),
  /** Set when the owner answers for a visit that is already booked. */
  visit_id: z.uuid().nullable(),
  problem: z.enum(PROBLEMS),
  details: z.string().trim().max(2000),
  since: z.enum(SINCE),
  eating: z.enum(AMOUNTS),
  energy: z.enum(AMOUNTS),
  vomiting_count: z.enum(VOMITING_COUNTS),
  // shortcut: a video sends only its name, upload the file itself once storage exists
  attachments: z.array(z.object({ name: z.string().max(255), preview: photo })).max(MAX_MESSAGE_PHOTOS),
});

export const bookingSchema = z.object({
  pet_id: z.uuid(),
  clinic_id: z.uuid(),
  service_id: z.uuid(),
  vet_id: z.uuid(),
  starts_at: z.iso.datetime(),
  /** The symptom check this booking started from. */
  check_id: z.uuid().nullable(),
  /** The reminder this booking started from. */
  reminder_id: z.uuid().nullable(),
  reason: z.string().trim().min(1, key("required")).max(2000, key("too_long")),
  /** The visit terms shown above the button. */
  agreed: z.literal(true),
});

export const SHARE_SCOPES = ["passport", "vaccines", "care_card"] as const;
export const SHARE_HOURS = [24, 168, 720] as const;
export const DECLINE_REASONS = ["cost", "timing", "second_opinion", "other"] as const;
export const CONSENT_KINDS = ["records_share", "telemedicine", "ai_notice", "terms"] as const;
/** Saved with every consent. Raise it when the text an owner accepts changes. */
export const CONSENT_VERSION = "1";
/** Sharing records is a free choice. The others are needed to use the app. */
export const consentsSchema = z.array(z.enum(CONSENT_KINDS)).refine((given) => CONSENT_KINDS.every((k) => k === "records_share" || given.includes(k)), key("required"));
export const NOTIFY_TYPES = ["visits", "records", "reminders", "messages", "estimates", "payments"] as const;
export const NOTIFY_CHANNELS = ["in_app", "email", "push"] as const;
export const notifySchema = z.record(z.enum(NOTIFY_TYPES), z.record(z.enum(NOTIFY_CHANNELS), z.boolean()));

export const messageSchema = z
  .object({ body: z.string().trim().max(2000, key("too_long")), photos: z.array(photo.unwrap()).max(MAX_MESSAGE_PHOTOS) })
  .refine((m) => m.body || m.photos.length > 0, key("required"));
