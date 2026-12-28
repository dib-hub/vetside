import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cn } from "cn";
import { getFormatter, getTranslations } from "next-intl/server";
import { Page } from "@/components/owner/page";
import { Column, Columns } from "@/components/shared/columns";
import { LinkButton } from "@/components/shared/link-button";
import { Money } from "@/components/shared/money";
import { Panel } from "@/components/shared/panel";
import { Section } from "@/components/shared/section";
import { Day, VisitTime, When } from "@/components/shared/time";
import { InstallPrompt } from "@/components/owner/install-prompt";
import { ClinicClosed } from "@/components/owner/clinic-closed";
import { MessageClinic } from "@/components/owner/message-clinic";
import { PlanList } from "@/components/owner/plan-list";
import { PetPicture } from "@/components/shared/pet-picture";
import { Stamp } from "@/components/shared/stamp";
import { Status } from "@/components/shared/status";
import { visitStatus } from "@/components/owner/agenda";
import { AddToCalendar } from "@/components/owner/add-to-calendar";
import { YourAnswers } from "@/components/owner/your-answers";
import { ChangeVisit, Countdown, JoinButton, PayOwed, PayVisit, RateVisit, VisitChecklist } from "@/components/owner/visit-actions";
import { canAnswer, isUpcoming } from "@repo/core/owner/logic";
import { VisitEnded } from "@/components/owner/visit-ended";
import { getAnswers, getLinkedClinics, getOwner, getPayments, getReminders, getVisit } from "@/lib/owner/queries";

export async function generateMetadata({ params }: PageProps<"/app/visits/[id]">): Promise<Metadata> {
  return { title: (await getVisit((await params).id))?.service_name ?? (await getTranslations("shared.common"))("not_found_title") };
}

export default async function VisitPage({ params }: PageProps<"/app/visits/[id]">) {
  const { now, profile } = await getOwner();
  const { id } = await params;
  const [visit, { payments, cards }, check, reminders, linked, t, f] = await Promise.all([getVisit(id), getPayments(), getAnswers(id), getReminders(), getLinkedClinics(), getTranslations("owner.visits"), getFormatter()]);
  if (!visit) notFound();
  const { clinic, summary } = visit;
  const upcoming = isUpcoming(visit, now);
  const owed = visit.status === "completed" && payments.find((p) => p.visit_id === visit.id && p.status === "failed");
  const passedAway = Boolean(visit.pet.deceased_at);
  const live = upcoming && visit.status !== "pending_payment" && !passedAway;
  const answerable = canAnswer(visit, now) && !passedAway;
  const nextCheck = reminders.find((r) => r.visit_id === id);
  const nextBooking = nextCheck?.booking;
  const paid = payments.filter((p) => p.kind === "charge" && p.status === "paid");
  const firstPaid = visit.status === "booked" && paid.length === 1 && paid[0].visit_id === visit.id;
  const tz = profile.timezone;

  return (
    <Page title={t("row", { service: visit.service_name, pet: visit.pet_name })} back={{ href: "/app/visits", label: t("title") }} action={<Status value={visitStatus(visit)} />}>
      <div className={cn("grid overflow-hidden rounded-3xl", visit.pet.photo_path && "md:grid-cols-[minmax(0,2fr)_minmax(0,5fr)]", live && "text-inverse-foreground")}>
        {visit.pet.photo_path && <PetPicture big pet={visit.pet} className="min-h-36 rounded-none md:min-h-72" />}
        <div className={cn("grid content-center justify-items-start gap-4 p-6 md:px-12 md:py-8", live ? "bg-inverse" : "bg-card")}>
          {live && <Countdown startsAt={visit.starts_at} serverNow={now} />}
          <div className="font-display text-xl md:text-[1.75rem] md:leading-9"><VisitTime at={visit.starts_at} tz={tz} clinicTz={clinic.timezone} /></div>
          <div>
            <p className="text-lg font-semibold">{visit.vet_name}</p>
            <p className={live ? "text-inverse-foreground/80" : "text-muted-foreground"}>{clinic.name}</p>
          </div>
          {live && <JoinButton visit={visit} serverNow={now} />}
        </div>
      </div>
      <Columns lead>
        <Column>
          {upcoming && clinic.status !== "active" && <ClinicClosed clinic={clinic} booked={live} />}
          {visit.status === "pending_payment" && upcoming && clinic.status === "active" && <PayVisit visit={visit} card={cards.find((c) => c.clinic_id === clinic.id)} checkId={check?.id} serverNow={now} />}

          {owed && <PayOwed visit={visit} amountCents={owed.amount_cents} currency={owed.currency} />}

          {!upcoming && visit.status !== "completed" && <VisitEnded visit={visit} checkId={check?.id} payments={payments.filter((p) => p.visit_id === visit.id)} canBook={!visit.pet.deceased_at && linked.some((c) => c.id === clinic.id)} />}

          {live && answerable && <VisitChecklist visit={visit} clinic={clinic.name} check={check && { question: check.question, photos: check.attachments.length }} />}

          {firstPaid && <InstallPrompt />}

          {summary && (
            <>
              <Section title={t("summary")}>
                <Panel className="grid gap-4">
                  <p className="font-display text-[1.75rem] leading-9 text-balance">{summary.headline}</p>
                  <p className="max-w-lg">{summary.found}</p>
                  <div className="flex flex-wrap items-center gap-4 border-t pt-4">
                    <Stamp text={t("stamp", { vet: visit.vet_name.split(" ").at(-1) ?? "", date: f.dateTime(new Date(summary.approved_at), { day: "numeric", month: "short", timeZone: tz }) })} />
                    <p className="flex-1 basis-32 text-sm text-muted-foreground">{t("approved_by", { vet: visit.vet_name })}</p>
                  </div>
                </Panel>
              </Section>
              <Columns>
                {visit.plan.length > 0 && <Section title={t("plan")}><PlanList visitId={visit.id} items={visit.plan} /></Section>}
                {summary.watch_for.length > 0 && (
                  <Section title={t("watch_for")}>
                    <Panel className="grid gap-3">
                      <ul className="list-disc space-y-1 pl-6">{summary.watch_for.map((w) => <li key={w}>{w}</li>)}</ul>
                    </Panel>
                  </Section>
                )}
              </Columns>
            </>
          )}
          {visit.status === "completed" && !summary && <Panel className="text-muted-foreground">{t("summary_soon")}</Panel>}

          {check && <YourAnswers check={check} change={answerable && !check.question ? `/app/check?visit=${id}` : null} />}
        </Column>

        <Column>
          {summary?.next_check && !passedAway && (
            <Panel className="flex flex-wrap items-center justify-between gap-3">
              <p>{t.rich("next_check", { date: () => <strong key="d" className="font-semibold"><Day date={summary.next_check ?? ""} /></strong> })}</p>
              {nextCheck?.status === "done" ? <Status value="done" /> : nextBooking ? (
                <>
                  <p>{t.rich("next_booked", { date: () => <When key="d" at={nextBooking.starts_at} tz={tz} /> })}</p>
                  <LinkButton variant="outline" href={`/app/visits/${nextBooking.id}`}>{t("see")}</LinkButton>
                </>
              ) : <LinkButton href={`/app/book?pet=${visit.pet_id}&clinic=${clinic.id}${nextCheck ? `&reminder=${nextCheck.id}` : ""}`}>{t("book")}</LinkButton>}
            </Panel>
          )}

          {visit.estimate_id && (
            <Panel className="flex flex-wrap items-center justify-between gap-3">
              <p>{t("has_estimate")}</p>
              <LinkButton variant="outline" href={`/app/estimates/${visit.estimate_id}`}>{t("see_estimate")}</LinkButton>
            </Panel>
          )}

          <Section title={t("help")}>
            <div className="flex flex-wrap gap-2">
              <MessageClinic petId={visit.pet_id} clinicId={clinic.id} topic={visit.service_name} visitId={visit.id} label={t("message")} />
              {live && visit.status === "booked" && <AddToCalendar visit={visit} pet={visit.pet_name} clinic={clinic} now={now} />}
              {visit.receipt_url && <LinkButton variant="outline" href={visit.receipt_url} target="_blank" rel="noreferrer">{t.rich("receipt", { amount: () => <Money key="m" cents={visit.price_cents} currency={visit.currency} /> })}</LinkButton>}
            </div>
            {upcoming && <ChangeVisit visit={visit} clinic={clinic} tz={tz} serverNow={now} />}
          </Section>
          {visit.status === "completed" && <RateVisit visitId={visit.id} vet={visit.vet_name} rating={visit.rating} />}
        </Column>
      </Columns>
    </Page>
  );
}
