"use client";

import { useEffect, useState } from "react";
import { CalendarPlus, Check } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { Textarea } from "@/components/ui/textarea";
import { checkRules, createBooking, samplePayVisit } from "@/lib/actions/owner";
import { icsFile } from "@repo/core/owner/logic";
import type { VisitMode } from "@repo/core";
import type { Decision } from "@repo/core/rules/engine";
import type { Clinic, Pet, Slot } from "@/lib/owner/types";
import { HoldTimer } from "./hold-timer";
import { InstallPrompt, NotifyMe } from "./install-prompt";
import { Page } from "@/components/owner/page";
import { Column, Columns } from "@/components/shared/columns";
import { Banner } from "@/components/shared/banner";
import { CheckRow } from "@/components/shared/check-row";
import { Choices } from "@/components/shared/choices";
import { aria, Field } from "@/components/shared/field";
import { LinkButton } from "@/components/shared/link-button";
import { Money } from "@/components/shared/money";
import { Panel } from "@/components/shared/panel";
import { ActionError, Problem } from "@/components/shared/problem";
import { VisitTime } from "@/components/shared/time";
import { PaymentForm } from "./payment-form";
import { RulesBanner } from "./rules-banner";
import { SlotPicker } from "./slot-picker";
import { focusFirstProblem, useRun } from "@/components/shared/use-run";

type Step = "service" | "time" | "details" | "pay" | "done";

export function Booking({ pets, clinics, tz, serverNow, initial }: { pets: Pet[]; clinics: Clinic[]; tz: string; serverNow: number; initial: { petId: string; clinicId: string; mode: VisitMode | null; reason: string; checkId: string | null; firstPaid: boolean } }) {
  const t = useTranslations("owner.book");
  const f = useFormatter();
  const { run, pending, error } = useRun();
  const [step, setStep] = useState<Step>("service");
  const [petId, setPetId] = useState(initial.petId);
  const [clinicId, setClinicId] = useState(initial.clinicId);
  const [serviceId, setServiceId] = useState(() => clinics.find((c) => c.id === initial.clinicId)?.services.find((s) => s.mode === initial.mode)?.id ?? null);
  const [vetId, setVetId] = useState("any");
  const [slot, setSlot] = useState<Slot | null>(null);
  const [reason, setReason] = useState(initial.reason);
  const [agreed, setAgreed] = useState(false);
  const [tried, setTried] = useState(false);
  const [hold, setHold] = useState<{ visit_id: string; hold_expires_at: string } | null>(null);
  const [rules, setRules] = useState<{ key: string; decision: Decision | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Kept from before the payment, because paying makes the next answer "no".
  const [firstPaid] = useState(initial.firstPaid);

  const pet = pets.find((p) => p.id === petId) ?? pets[0];
  const clinic = clinics.find((c) => c.id === clinicId) ?? clinics[0];
  const service = clinic.services.find((s) => s.id === serviceId);
  const vet = clinic.vets.find((v) => v.id === (slot?.vet_id ?? vetId));
  const forVet = slot?.vet_id ?? (vetId === "any" ? null : vetId);
  const startsAt = slot?.starts_at ?? null;
  const rulesKey = `${petId}/${clinicId}/${forVet}/${startsAt}`;
  const loaded = rules?.key === rulesKey;
  const decision = loaded ? rules.decision : null;

  useEffect(() => {
    let current = true;
    const save = (decision: Decision | null) => current && setRules({ key: rulesKey, decision });
    checkRules(petId, clinicId, forVet, startsAt).then((result) => save(result.ok ? result.data : null), () => save(null));
    return () => {
      current = false;
    };
  }, [rulesKey, petId, clinicId, forVet, startsAt, attempt]);

  const go = (next: Step) => { setStep(next); scrollTo(0, 0); };
  // No answer from the rules engine yet counts as "not allowed".
  const videoBlocked = service?.mode === "video" && (!decision || decision.mode === "IN_PERSON_REQUIRED");
  const clinicVisit = clinic.services.find((s) => s.mode === "in_person");
  const price = service && f.number(service.price_cents / 100, { style: "currency", currency: service.currency });

  const banner = service?.mode === "video" && (decision ? (
    <RulesBanner decision={decision} action={(videoBlocked || decision.reasons.includes("rx_until_exam")) && clinicVisit ? <Button variant="outline" onClick={() => { setServiceId(clinicVisit.id); setSlot(null); setStep("service"); }}>{t("choose_clinic_visit")}</Button> : null} />
  ) : loaded && (
    <Banner tone="warning" action={<Button variant="outline" onClick={() => { setRules(null); setAttempt(attempt + 1); }}>{t("try_again")}</Button>}>{t("rules_error")}</Banner>
  ));
  const summary = service && slot && (
    <Panel className="grid gap-1">
      <p className="font-display text-xl">{t("summary", { service: service.name, pet: pet.name })}</p>
      <p>{vet?.name}, {clinic.name}</p>
      <p><VisitTime at={slot.starts_at} tz={tz} clinicTz={clinic.timezone} /></p>
      <p className="font-medium"><Money cents={service.price_cents} currency={service.currency} /></p>
    </Panel>
  );

  if (step === "service")
    return (
      <Page title={t("title")}>
        <Columns>
          <Column>
            {pets.length > 1 && <Choices legend={t("who")} name="pet" value={petId} onChange={(v) => { setPetId(v); setSlot(null); }} options={pets.map((p) => ({ value: p.id, label: p.name }))} />}
            {clinics.length > 1 && (
              <Choices legend={t("clinic")} name="clinic" stacked value={clinicId} onChange={(v) => { setClinicId(v); setServiceId(null); setVetId("any"); setSlot(null); }} options={clinics.map((c) => ({ value: c.id, label: c.name, note: c.city }))} />
            )}
          </Column>
          <Column>
            <Choices
              legend={t("service")}
              name="service"
              stacked
              value={serviceId}
              onChange={(v) => { setServiceId(v); setSlot(null); }}
              options={clinic.services.map((s) => ({ value: s.id, label: s.name, note: t("service_note", { mode: s.mode, minutes: s.duration_min, price: f.number(s.price_cents / 100, { style: "currency", currency: s.currency }) }) }))}
            />
            {banner}
            {clinic.vets.length > 1 && <Choices legend={t("vet")} name="vet" value={vetId} onChange={(v) => { setVetId(v); setSlot(null); }} options={[{ value: "any", label: t("any_vet") }, ...clinic.vets.map((v) => ({ value: v.id, label: v.name }))]} />}
          </Column>
        </Columns>
        <Button className="sm:justify-self-start" disabled={!service || videoBlocked} onClick={() => go("time")}>{t("choose_time")}</Button>
      </Page>
    );

  if (step === "time" && service)
    return (
      <Page title={t("time_title")} intro={t("time_intro", { service: service.name, clinic: clinic.name })}>
        <SlotPicker key={`${service.id}/${vetId}`} clinic={clinic} serviceId={service.id} vetId={vetId === "any" ? null : vetId} tz={tz} value={slot} onChange={setSlot} />
        <div className="grid gap-2 sm:flex">
          <Button disabled={!slot} onClick={() => go("details")}>{t("next")}</Button>
          <Button variant="ghost" onClick={() => go("service")}>{t("back")}</Button>
        </div>
      </Page>
    );

  if (step === "details" && service && slot)
    return (
      <Page title={t("details_title")}>
        <Columns>
          <Column>
            {summary}
            {banner}
          </Column>
          <form noValidate className="grid gap-4" onSubmit={(e) => {
            e.preventDefault();
            setTried(true);
            focusFirstProblem(e.currentTarget);
            if (!reason.trim() || !agreed) return;
            run(() => createBooking({ pet_id: petId, clinic_id: clinicId, service_id: service.id, vet_id: slot.vet_id, starts_at: slot.starts_at, check_id: initial.checkId, reason }), (h) => { setHold(h); go("pay"); });
          }}>
            <Field id="reason" label={t("reason")} hint={t("reason_hint")} error={tried && !reason.trim() ? "required" : undefined}>
              <Textarea {...aria("reason", tried && !reason.trim())} rows={4} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <CheckRow checked={agreed} onChange={(e) => setAgreed(e.target.checked)} aria-describedby="agree-note">
              <span className="max-w-lg">{t(service.mode === "video" ? "consent_video" : "consent_clinic", { clinic: clinic.name, hours: clinic.cancel_cutoff_hours, percent: clinic.collect_at === "booking" ? clinic.refund_percent : 100 })}</span>
            </CheckRow>
            <div id="agree-note" role="alert">{tried && !agreed && <Problem>{t("consent_needed")}</Problem>}</div>
            <ActionError error={error} />
            <div className="grid gap-4 sm:flex sm:gap-2">
              <Button type="submit" disabled={pending || videoBlocked}>{pending ? t("holding") : t(clinic.collect_at === "after_visit" ? "to_card" : "to_payment")}</Button>
              {(error === "slot_taken" || error === "needs_exam") && <Button variant="outline" onClick={() => { setSlot(null); go("time"); }}>{t("other_time")}</Button>}
              <Button variant="ghost" onClick={() => go("time")}>{t("back")}</Button>
            </div>
          </form>
        </Columns>
      </Page>
    );

  if (step === "pay" && service && hold)
    return (
      <Page title={t(clinic.collect_at === "after_visit" ? "card_title" : "pay_title")}>
        <Columns>
          {summary}
          <Column>
            <HoldTimer until={hold.hold_expires_at} serverNow={serverNow} expired={<Button variant="outline" onClick={() => { setHold(null); setSlot(null); go("time"); }}>{t("other_time")}</Button>}>
              <PaymentForm
                saveOnly={clinic.collect_at === "after_visit"}
                payLabel={clinic.collect_at === "after_visit" ? t("save_card") : t("pay", { price: price ?? "" })}
                onPay={() => samplePayVisit(hold.visit_id)}
                onPaid={() => go("done")}
              />
            </HoldTimer>
          </Column>
        </Columns>
      </Page>
    );

  if (step === "done" && service && slot && hold) {
    const ends_at = new Date(Date.parse(slot.starts_at) + service.duration_min * 60_000).toISOString();
    const ics = icsFile({ id: hold.visit_id, title: t("summary", { service: service.name, pet: pet.name }), location: service.mode === "video" ? t("video_place") : `${clinic.name}, ${clinic.city}`, starts_at: slot.starts_at, ends_at });
    return (
      <Page title={<span role="status" className="flex items-center gap-3"><Check aria-hidden className="size-8 text-primary" strokeWidth={1.5} nonScalingStroke />{t("done_title")}</span>} intro={t("done_intro")}>
        <Columns>
          <Column>
            {summary}
            <div className="grid gap-3 sm:flex">
              <LinkButton href={`/app/visits/${hold.visit_id}`}>{t("see_visit")}</LinkButton>
              <LinkButton variant="outline" prefetch={false} href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`} download="visit.ics"><CalendarPlus aria-hidden strokeWidth={1.5} />{t("add_to_calendar")}</LinkButton>
            </div>
          </Column>
          <Column>
            <NotifyMe />
            {firstPaid && clinic.collect_at === "booking" && <InstallPrompt />}
          </Column>
        </Columns>
      </Page>
    );
  }
  return null;
}
