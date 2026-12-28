import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { DAY, MINUTE } from "@repo/core/owner/logic";
import type { Rule } from "@repo/core/rules/keys";
import { seedRules } from "@repo/core/rules/seed";
import type { AuditRow } from "@/lib/audit";
import { CLINIC, sampleId } from "@/lib/sample-ids";
import type * as T from "./types";

// shortcut: made-up data in memory (only the legal rules are real, from the spec), delete this file when supabase/ exists

export type AdminStore = {
  admin: Omit<T.Admin, "now"> | null;
  clinics: T.AdminClinic[];
  overview: Omit<T.Overview, "active_clinics" | "usage">;
  usage: T.Usage;
  rules: Rule[];
  redFlags: T.RedFlagList[];
  templates: T.Template[];
  cron: T.SystemHealth["cron"];
  webhooks: T.WebhookFailure[];
  ai: T.AiFailure[];
  breakGlass: T.BreakGlass[];
  audit: AuditRow[];
  seeded_at: number;
};

const stores = ((globalThis as { __adminDemo?: Map<string, AdminStore> }).__adminDemo ??= new Map());

/** One store per `demo` cookie: "empty" is a new platform, "not-admin" is a visitor without the role, anything else is busy. */
export async function openAdminStore(): Promise<AdminStore> {
  const key = (await cookies()).get("demo")?.value ?? "full";
  await io();
  const store = stores.get(key) ?? seed(key.split("~")[0]);
  stores.set(key, store);
  return store;
}

export const newId = () => crypto.randomUUID();
const iso = (ms: number) => new Date(ms).toISOString();
const day = (ms: number) => iso(ms).slice(0, 10);

function seed(scenario: string): AdminStore {
  const now = Date.now();
  const admin = scenario === "not-admin" ? null : { name: "Rowan Ellis", email: "rowan@example.com", timezone: "America/Los_Angeles" };
  const rules = seedRules(day(now - 2 * DAY)).map((r) => ({
    ...r,
    // shortcut: California's exam rule starts on 2027-01-01 and the sample visits need it now, delete this line after that day
    ...(r.key === "vcpr_validity" && { effective_from: "2020-01-01" }),
    checked_on: r.key === "online_rx_sale_allowed" ? day(now - 100 * DAY) : r.checked_on,
  }));
  const run = (ago: number, duration_ms: number, error: string | null = null): T.CronRun => ({ last_run_at: iso(now - ago), duration_ms, ok: !error, error });
  const cron: AdminStore["cron"] = { "ai-queue": run(40_000, 4200), notify: run(3 * MINUTE, 1800), holds: run(3 * MINUTE, 300), links: run(25 * MINUTE, 650), nightly: run(9 * 60 * MINUTE, 48_000) };
  const starter = {
    all: ["Trouble breathing, or blue or pale gums", "Collapsed or cannot stand", "Having a seizure", "Bleeding that will not stop", "Hit by a car or had a bad fall", "Ate something toxic: chocolate, xylitol, grapes or raisins, rat poison, antifreeze or human medicine", "Signs of heatstroke", "Eye injury"],
    dog: ["Swollen, hard belly with retching and nothing coming up"],
    cat: ["Male cat straining to pee with little or no urine", "Breathing with an open mouth", "Ate any part of a lily"],
    rabbit: ["No food or droppings for 12 hours"],
  };
  const draft = (species: T.RedFlagSpecies, items: string[], versions: T.RedFlagVersion[] = []): T.RedFlagList => ({ species, versions, draft: items, draft_saved_at: iso(now - 3 * DAY) });
  const none = (species: T.RedFlagSpecies): T.RedFlagList => ({ species, versions: [], draft: null, draft_saved_at: null });

  if (scenario === "empty")
    return {
      admin, clinics: [], overview: { monthly_owners: 0, visits_week: 0 },
      usage: { video_minutes: 0, emails_today: 0, emails_month: 0, ai_calls: 0, ai_cost_cents: 0 }, rules,
      redFlags: [draft("all", starter.all), draft("dog", starter.dog), draft("cat", starter.cat), draft("rabbit", starter.rabbit), none("bird"), none("reptile"), none("small_mammal"), none("other")],
      templates: templates(now), cron, webhooks: [], ai: [], breakGlass: [], audit: [], seeded_at: now,
    };

  const signed = (items: string[], daysAgo: number, version = 1): T.RedFlagVersion => ({ version, items, reviewed_by: "Dr. Sample Vet, DVM", published_at: iso(now - daysAgo * DAY) });
  const clinic = (c: Pick<T.AdminClinic, "id" | "name" | "city" | "subdivision"> & Partial<T.AdminClinic>): T.AdminClinic => ({
    country: "US", status: "active", paused_from: null, paused_reason: null, plan: "growth", locations: 1,
    subscription: { status: "active", trial_end: null, current_period_end: iso(now + 12 * DAY), past_due_since: null },
    stripe: { status: "ready", needs: null }, usage: { video_visits: 0, clinic_visits: 0, video_minutes: 0, emails: 0, ai_calls: 0 }, ...c,
  });

  return {
    admin,
    clinics: [
      clinic({ id: CLINIC.harbor, name: "Harbor Animal Clinic", city: "San Diego", subdivision: "US-CA", usage: { video_visits: 64, clinic_visits: 212, video_minutes: 1290, emails: 820, ai_calls: 143 } }),
      clinic({ id: CLINIC.mission, name: "Mission Hills Vets", city: "San Diego", subdivision: "US-CA", plan: "starter", subscription: { status: "past_due", trial_end: null, current_period_end: iso(now - 6 * DAY), past_due_since: iso(now - 6 * DAY) }, usage: { video_visits: 11, clinic_visits: 96, video_minutes: 214, emails: 240, ai_calls: 31 } }),
      clinic({ id: CLINIC.saguaro, name: "Saguaro Pet Hospital", city: "Phoenix", subdivision: "US-AZ", locations: 2, subscription: { status: "trialing", trial_end: iso(now + 9 * DAY), current_period_end: null, past_due_since: null }, usage: { video_visits: 22, clinic_visits: 140, video_minutes: 402, emails: 310, ai_calls: 58 } }),
      clinic({ id: sampleId(14), name: "Juneberry Veterinary", city: "Sacramento", subdivision: "US-CA", status: "onboarding", plan: "starter", subscription: { status: "trialing", trial_end: iso(now + 57 * DAY), current_period_end: null, past_due_since: null }, stripe: { status: "waiting", needs: "Bank account details" }, usage: { video_visits: 0, clinic_visits: 0, video_minutes: 0, emails: 6, ai_calls: 0 } }),
      clinic({ id: sampleId(15), name: "Lakeside Cat Clinic", city: "Orlando", subdivision: "US-FL", subscription: { status: "past_due", trial_end: null, current_period_end: iso(now - 19 * DAY), past_due_since: iso(now - 19 * DAY) }, usage: { video_visits: 0, clinic_visits: 21, video_minutes: 0, emails: 44, ai_calls: 2 } }),
      clinic({ id: sampleId(16), name: "Northgate Exotics", city: "San Jose", subdivision: "US-CA", status: "suspended", paused_from: "active", paused_reason: "Stripe closed the account and nobody at the clinic answers. Ticket 104.", plan: "starter", stripe: { status: "restricted", needs: "Proof of business address" }, subscription: { status: "canceled", trial_end: null, current_period_end: null, past_due_since: null } }),
    ],
    overview: { monthly_owners: 1386, visits_week: 128 },
    usage: { video_minutes: 1906, emails_today: 84, emails_month: 1420, ai_calls: 234, ai_cost_cents: 612 },
    rules,
    redFlags: [
      { ...none("all"), versions: [signed(starter.all, 30, 2), signed(starter.all.slice(0, 7), 60)] },
      { ...none("dog"), versions: [signed(starter.dog, 60)] },
      draft("cat", starter.cat, [signed(starter.cat.slice(0, 2), 60)]),
      draft("rabbit", starter.rabbit),
      none("bird"), none("reptile"), none("small_mammal"), none("other"),
    ],
    templates: templates(now),
    cron: { ...cron, notify: run(3 * MINUTE, 1800, "Resend answered 429: daily limit close, 3 emails not sent"), links: run(95 * MINUTE, 650) },
    webhooks: [
      { id: sampleId(201), provider: "stripe", type: "payment_intent.succeeded", event_id: "evt_sample_7Qk2", received_at: iso(now - 38 * MINUTE), error: "Visit not found for this payment" },
      { id: sampleId(202), provider: "daily", type: "meeting.ended", event_id: "evt_sample_d91x", received_at: iso(now - 5 * 60 * MINUTE), error: "Timed out after 10 seconds" },
    ],
    ai: [
      { id: sampleId(203), task: "extract_record", model: "gemini-sample", prompt_version: "extract-4", error: "Answer did not match the expected shape, twice", latency_ms: 9120, tokens: 5210, at: iso(now - 52 * MINUTE) },
      { id: sampleId(204), task: "intake_summary", model: "gemini-sample", prompt_version: "intake-2", error: "The model was busy (503)", latency_ms: 1300, tokens: 0, at: iso(now - 3 * 60 * MINUTE) },
    ],
    audit: [],
    seeded_at: now,
    breakGlass: [
      { id: sampleId(205), admin_email: "rowan@example.com", admin_name: "Rowan Ellis", clinic_id: CLINIC.harbor, clinic_name: "Harbor Animal Clinic", reason: "Clinic reported a visit note attached to the wrong pet. Ticket 118.", started_at: iso(now - 4 * DAY), expires_at: iso(now - 4 * DAY + 60 * MINUTE) },
      { id: sampleId(206), admin_email: "kit@example.com", admin_name: "Kit Moreno", clinic_id: CLINIC.saguaro, clinic_name: "Saguaro Pet Hospital", reason: "Import showed wrong weights for 12 patients. Ticket 97.", started_at: iso(now - 19 * DAY), expires_at: iso(now - 19 * DAY + 60 * MINUTE) },
    ],
  };
}

function templates(now: number): T.Template[] {
  const english: Record<T.TemplateKind, [subject: string, body: string]> = {
    magic_link: ["Your sign-in link", "Tap to sign in:\n{{link}}\n\nThe link works once, for one hour. If you did not ask for it, ignore this email."],
    welcome: ["Welcome to Vetside", "Hi {{owner_name}},\n\nAdd your pet and link your clinic to get started:\n{{link}}"],
    household_invite: ["{{owner_name}} invited you to {{household_name}}", "{{owner_name}} wants to share their pets' care with you.\n\nJoin here:\n{{link}}"],
    booking_confirmed: ["{{pet_name}}'s visit is booked", "Hi {{owner_name}},\n\n{{pet_name}} will see {{vet_name}} at {{clinic_name}} on {{visit_time}}.\n\nSee or change the visit:\n{{link}}"],
    visit_24h: ["Tomorrow: {{pet_name}} and {{vet_name}}", "Hi {{owner_name}},\n\nA reminder that {{pet_name}} sees {{vet_name}} on {{visit_time}}.\n\nGet ready here:\n{{link}}"],
    visit_1h: ["{{pet_name}}'s visit starts in 1 hour", "{{vet_name}} will see {{pet_name}} at {{visit_time}}.\n\nJoin or get directions:\n{{link}}"],
    summary_ready: ["{{pet_name}}'s visit summary is ready", "Hi {{owner_name}},\n\n{{vet_name}} has written up {{pet_name}}'s visit and plan.\n\nRead it here:\n{{link}}"],
    estimate_sent: ["Estimate for {{pet_name}}", "Hi {{owner_name}},\n\n{{clinic_name}} sent an estimate for {{amount}}.\n\nSee what it covers:\n{{link}}"],
    follow_up: ["About {{pet_name}}'s care", "Hi {{owner_name}},\n\nWe wanted to check in about the care we discussed for {{pet_name}}. You can pay monthly:\n{{payment_plan_link}}\n\nReply any time.\n{{clinic_name}}"],
    reminder_due: ["{{pet_name}} is due: {{item}}", "Hi {{owner_name}},\n\n{{item}} is due on {{due_date}}.\n\nBook with {{clinic_name}}:\n{{link}}"],
    record_ready: ["Check {{pet_name}}'s new record", "Hi {{owner_name}},\n\nWe have read your file. Check each item before it is saved:\n{{link}}"],
    receipt: ["Receipt from {{clinic_name}}", "Hi {{owner_name}},\n\nYou paid {{amount}} for {{pet_name}}.\n\nSee your receipt:\n{{link}}"],
    payment_failed: ["Your payment did not go through", "Hi {{owner_name}},\n\nWe could not charge {{amount}} for {{pet_name}}'s visit.\n\nPay here:\n{{link}}"],
    clinic_invite: ["{{owner_name}} would like to use Vetside with you", "Hello {{clinic_name}},\n\nI'd like to book visits and share my pet's records with you on Vetside. Would you join?\n\n{{link}}\n\n{{owner_name}}"],
    referral_sent: ["Referral for {{pet_name}}", "{{clinic_name}} has referred {{pet_name}} to you.\n\nSee the records and update the status:\n{{link}}"],
    referral_updated: ["{{pet_name}}'s referral: {{status}}", "The referral for {{pet_name}} is now: {{status}}.\n\nOpen it:\n{{link}}"],
    staff_invite: ["Join {{clinic_name}} on Vetside", "You have been invited to {{clinic_name}}.\n\nSet up your account:\n{{link}}"],
    vcpr_expiring: ["{{count}} patients need an exam soon", "{{count}} patients at {{clinic_name}} have an exam that runs out within 30 days.\n\nSend reminders:\n{{link}}"],
    daily_digest: ["Today at {{clinic_name}}", "You have {{count}} visits today.\n\nOpen your board:\n{{link}}"],
    trial_ending: ["Your trial ends on {{due_date}}", "Add a card to keep {{clinic_name}} running after {{due_date}}:\n{{link}}"],
    invoice_failed: ["We could not take your payment", "The payment of {{amount}} for {{clinic_name}} failed. After 14 days the console becomes read-only.\n\nUpdate your card:\n{{link}}"],
  };
  const updated_at = iso(now - 21 * DAY);
  const list = (Object.keys(english) as T.TemplateKind[]).flatMap((kind) =>
    (["en-US", "en-GB", "en-CA"] as const).map((locale) => ({ kind, locale, subject: english[kind][0], body: english[kind][1], updated_at })),
  );
  return [
    ...list,
    { kind: "magic_link", locale: "fr-CA", subject: "Votre lien de connexion", body: "Appuyez pour vous connecter :\n{{link}}\n\nLe lien fonctionne une seule fois, pendant une heure.", updated_at },
    { kind: "booking_confirmed", locale: "fr-CA", subject: "Le rendez-vous de {{pet_name}} est confirmé", body: "Bonjour {{owner_name}},\n\n{{pet_name}} verra {{vet_name}} chez {{clinic_name}} le {{visit_time}}.\n\nVoir ou modifier le rendez-vous :\n{{link}}", updated_at },
  ];
}
