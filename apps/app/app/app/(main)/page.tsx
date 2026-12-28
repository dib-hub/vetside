import Link from "next/link";
import { redirect } from "next/navigation";
import { cn } from "cn";
import { Stethoscope } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { canPay, ReminderItem } from "@/components/owner/agenda";
import { PetCard } from "@/components/owner/pet-card";
import { Week } from "@/components/owner/week";
import { CardGrid, Column } from "@/components/shared/columns";
import { List } from "@/components/shared/list";
import { Mark } from "@/components/shared/mark";
import { PetPicture } from "@/components/shared/pet-picture";
import { textLink } from "@/components/shared/text-link";
import { Day, LedgerDate, When } from "@/components/shared/time";
import { CareCardView } from "@/components/owner/care-card";
import { ClosedAccount } from "@/components/owner/closed-account";
import { Page } from "@/components/owner/page";
import { Banner } from "@/components/shared/banner";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { Section } from "@/components/shared/section";
import { isUpcoming, weekOf } from "@repo/core/owner/logic";
import { getNotifications, getPayments, getPets, getRecentEvents, getReminders, getViewer, getVisits, type PetSummary } from "@/lib/owner/queries";
import type { Viewer } from "@/lib/owner/types";

export default async function Home() {
  const viewer = await getViewer();
  if (viewer.role === "sitter") return <SitterHome viewer={viewer} pets={await getPets()} />;
  if (viewer.deletion_requested_at) return <ClosedAccount requestedAt={viewer.deletion_requested_at} tz={viewer.profile.timezone} />;
  if (viewer.onboarding_step < 6) redirect("/app/onboarding");
  return <OwnerHome viewer={viewer} />;
}

async function OwnerHome({ viewer }: { viewer: Viewer }) {
  const [t, notices, kinds, f, pets, reminders, visits, events, notifications, { payments }] = await Promise.all([
    getTranslations("owner.home"), getTranslations("owner.notifications"), getTranslations("owner.timeline"), getFormatter(), getPets(), getReminders(), getVisits(), getRecentEvents(), getNotifications(), getPayments(),
  ]);
  const { now, profile } = viewer;
  const tz = profile.timezone;
  const hour = Number(new Date(now).toLocaleString("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tz }));
  const greeting = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const living = pets.filter((p) => !p.deceased_at);
  const next = reminders.filter((r) => r.status === "due" && !r.booking && !(r.snoozed_until && Date.parse(r.snoozed_until) > now)).slice(0, 3);
  const upcoming = visits.filter((v) => isUpcoming(v, now));
  const plan = notifications.find((n) => n.kind === "visit_summary" && !n.read_at);
  const unpaid = payments.filter((p) => p.payable);

  // A visit booked for a pet that has died can still be opened and cancelled here.
  const weekPet = living[0] ?? (upcoming.length || plan ? pets[0] : undefined);
  const { days, later } = weekOf(upcoming, now, tz);
  const inWeek = days.flatMap((d) => d.visits);
  // A payment that belongs to a visit this week is shown on its day.
  const loose = unpaid.filter((p) => !inWeek.some((v) => v.id === p.visit_id && v.status === "pending_payment"));

  const eventName = (e: (typeof events)[number]) => t("for_pet", { item: e.type === "weight" ? kinds("weight") : e.title, pet: e.pet_name });

  return (
    <Page
      title={t(greeting, { name: profile.full_name.split(" ")[0] })}
      intro={weekPet && t("week_summary", { count: inWeek.length })}
      action={living.length > 0 && <LinkButton href="/app/check" className="max-md:hidden"><Stethoscope aria-hidden strokeWidth={1.5} />{t("check_symptom")}</LinkButton>}
    >
      {loose.map((p) => (
        <Banner key={p.id} tone="warning" action={<LinkButton variant="outline" href={`/app/visits/${p.visit_id}`}>{t("pay_now")}</LinkButton>}>
          {t("payment_due", { amount: f.number(p.amount_cents / 100, { style: "currency", currency: p.currency }), clinic: p.clinic_name })}
        </Banner>
      ))}
      {/* Nothing is owed yet at a clinic that charges after the visit, but the time is only held until there is a card. */}
      {later.filter((v) => canPay(v) && v.clinic.collect_at === "after_visit").map((v) => (
        <Banner key={v.id} tone="warning" action={<LinkButton variant="outline" href={`/app/visits/${v.id}`}>{t("save_card")}</LinkButton>}>
          {t("card_needed", { pet: v.pet_name, clinic: v.clinic.name })}
        </Banner>
      ))}
      {weekPet && (
        <div className="grid gap-3">
          <Week days={days} serverNow={now} tz={tz} pet={weekPet} notice={plan ? { id: plan.id, href: plan.href, text: notices(plan.kind, plan.payload) } : null} />
          {later.length > 0 && <Link href="/app/visits" className={cn(textLink, "justify-self-start")}>{t("later_visits", { count: later.length })}</Link>}
        </div>
      )}
      {!living.length && <Empty title={t("no_pets")} action={<LinkButton href="/app/pets/new">{t("add_first_pet")}</LinkButton>}>{t("no_pets_body")}</Empty>}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16 xl:gap-24">
        <Column className="gap-12 lg:gap-16">
          {next.length > 0 && (
            <Section title={t("next_up")} action={<Link href="/app/reminders" className={textLink}>{t("all_reminders")}</Link>}>
              <List className="@container">{next.map((r) => <ReminderItem key={r.id} reminder={r} now={now} tz={tz} />)}</List>
            </Section>
          )}
          {events.length > 0 && (
            <section className="grid gap-3">
              <h2 className="font-display text-xl">{t("recent")}</h2>
              <ul className="divide-y border-y">
                {events.map((e) => (
                  <li key={e.id} className="grid min-h-12 grid-cols-[7rem_minmax(0,1fr)_auto] items-center gap-4 md:grid-cols-[8rem_minmax(0,1fr)_auto]">
                    <LedgerDate><Day date={e.date} /></LedgerDate>
                    {e.item && e.href
                      ? <a href={e.href} target="_blank" rel="noreferrer" className={textLink}>{eventName(e)}</a>
                      : <Link href={e.href ?? `/app/pets/${e.pet_id}?tab=timeline`} className={textLink}>{eventName(e)}</Link>}
                    {e.confirmed && <Mark className="size-7 text-primary" />}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </Column>
        {living.length > 0 && (
          <Section title={t("your_pets")}>
            <ul className="grid grid-cols-2 gap-4 md:gap-6">{living.map((p) => <li key={p.id}><PetCard pet={p} now={now} /></li>)}</ul>
          </Section>
        )}
      </div>
    </Page>
  );
}

async function SitterHome({ viewer: { access_until, household_name, now, profile }, pets }: { viewer: Viewer; pets: PetSummary[] }) {
  const t = await getTranslations("owner.home");
  if (access_until && Date.parse(access_until) < now) return <Page title={t("sitter_title")}><Empty title={t("sitter_over")}>{t("sitter_over_body", { household: household_name })}</Empty></Page>;
  return (
    <Page title={t("sitter_title")} intro={<>{t("sitter_intro")} {access_until && t.rich("sitter_until", { household: household_name, date: () => <When key="d" at={access_until} tz={profile.timezone} /> })}</>}>
      {!pets.length && <Empty title={t("sitter_empty")}>{t("sitter_empty_body")}</Empty>}
      <CardGrid>
        {pets.map((p) => (
          <Section key={p.id} title={<span className="flex items-center gap-3"><PetPicture pet={p} />{p.name}</span>}>
            <CareCardView card={p.care_card} />
          </Section>
        ))}
      </CardGrid>
    </Page>
  );
}
