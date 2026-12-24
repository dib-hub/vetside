import { DRUG_CLASSES, RULE_KEYS, RULE_TYPES, type RuleKey, type RuleValue } from "@repo/core/rules/keys";
import { REQUESTED_MODES } from "@repo/core/rules/engine";
import { LOCALES, SPECIES } from "@repo/core";
import { COUNTRIES, REGIONS } from "@repo/core/owner/places";
import { key } from "@repo/core/validation";
import { z } from "zod";
import { TEMPLATE_KINDS } from "./types";

export const reason = z.string().trim().min(10, key("reason")).max(500, key("too_long"));
export const ruleKey = z.enum(RULE_KEYS);
/** Only places an owner can pick. Rules for any other code, such as UK instead of GB, would never be read. */
export const region = z
  .object({ country: z.string(), subdivision: z.string().nullable() })
  .refine(({ country, subdivision }) => COUNTRIES.includes(country) && (subdivision === null || REGIONS[country]?.some((r) => r.code === subdivision)));

/** What the rule form holds. Every kind of answer has its own field, and only the one for this rule is read. */
export const ruleForm = z.object({
  yes: z.string().max(3),
  number: z.string().max(10),
  in_person_months: z.string().max(10),
  video_months: z.string().max(10),
  classes: z.array(z.string()).max(20),
  effective_from: z.string().max(10),
  effective_to: z.string().max(10),
  source_url: z.string().max(500),
  checked_on: z.string().max(10),
});

const count = z.string().trim().regex(/^\d{1,4}$/, key("whole_number")).transform(Number);
const unused = z.string().transform(() => undefined);

/** `current` is the start of the last rule that began, even if it has ended. An earlier start would never take effect, so it is refused. */
export const ruleSchema = (rule: RuleKey, { today, current }: { today: string; current: string | null }) => {
  const type = RULE_TYPES[rule];
  return z
    .object({
      yes: type === "boolean" ? z.string().refine((s) => s === "yes" || s === "no", key("required")).transform((s) => s === "yes") : unused,
      number: type === "integer" ? count : unused,
      in_person_months: type === "validity" ? count : unused,
      video_months: type === "validity" ? count : unused,
      classes: type === "list" ? z.array(z.string()).pipe(z.array(z.enum(DRUG_CLASSES))) : z.array(z.string()).transform(() => undefined),
      effective_from: z.iso.date(key("date")).refine((d) => !current || d >= current, key("before_current")),
      effective_to: z.union([z.literal(""), z.iso.date(key("date"))]),
      source_url: z.string().trim().pipe(z.url({ protocol: /^https$/, hostname: z.regexes.domain, message: key("url") })),
      checked_on: z.iso.date(key("date")).refine((d) => d <= today, key("not_future")),
    })
    .refine((v) => !v.effective_to || v.effective_to > v.effective_from, { path: ["effective_to"], message: key("after_start") })
    .transform((v) => ({
      value: (v.yes ?? v.number ?? v.classes ?? { in_person_months: v.in_person_months, video_months: v.video_months }) as RuleValue,
      effective_from: v.effective_from, effective_to: v.effective_to || null, source_url: v.source_url, checked_on: v.checked_on,
    }));
};

export const testVisit = z.object({
  region,
  licensed: z.boolean(),
  is_new: z.boolean(),
  requested_mode: z.enum(REQUESTED_MODES),
  drug_classes: z.array(z.enum(DRUG_CLASSES)),
  last_clinic: z.iso.date().nullable(),
  last_video: z.iso.date().nullable(),
  at: z.iso.date(),
});

export const redFlagSpecies = z.enum(["all", ...SPECIES]);
export const redFlagItems = z.array(z.string().max(200)).max(50);
export const reviewer = z.string().trim().min(3, key("required")).max(100, key("too_long"));

export const templateKind = z.enum(TEMPLATE_KINDS);
export const locale = z.enum(LOCALES);
export const templateSchema = z.object({
  subject: z.string().trim().min(1, key("required")).max(150, key("too_long")),
  body: z.string().trim().min(1, key("required")).max(5000, key("too_long")),
});
