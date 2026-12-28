"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { Textarea } from "@/components/ui/textarea";
import { checkRules, createBooking, releaseHold, samplePayVisit } from "@/lib/actions/owner";
import type { VisitMode } from "@repo/core";
import type { Decision } from "@repo/core/rules/engine";
import type { Clinic, Pet, SavedCard, Slot } from "@/lib/owner/types";
import { AddToCalendar } from "./add-to-calendar";
import { ClinicClosed } from "./clinic-closed";
import { HoldTimer } from "./hold-timer";
import { InstallPrompt, NotifyMe } from "./install-prompt";
import { Page } from "@/components/owner/page";
import { ActionButton } from "@/components/shared/action-button";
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

export function Booking({ pets, clinics, cards, tz, serverNow, initial }: { pets: Pet[]; clinics: Clinic[]; cards: SavedCard[]; tz: string; serverNow: number; initial: { petId: string | null; clinicId: string; mode: VisitMode | null; reason: string; checkId: string | null; reminderId: string | null; firstPaid: boolean } }) {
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
  // A clinic unlinked in another tab must not empty this page.
  const [firstClinics] = useState(clinics);

  const pet = pets.find((p) => p.id === petId);
  const clinic = [...clinics, ...firstClinics].find((c) => c.id === clinicId) ?? clinics[0];
  const service = clinic.services.find((s) => s.id === serviceId);
  const vet = clinic.vets.find((v) => v.id === (slot?.vet_id ?? vetId));
  const forVet = slot?.vet_id ?? (vetId === "any" ? null : vetId);
  const startsAt = slot?.starts_at ?? null;
  const rulesKey = `${petId}/${clinicId}/${forVet}/${startsAt}`;
  const loaded = rules?.key === rulesKey;
  const decision = loaded ? rules.decision : null;

  useEffect(() => {
    if (!petId) return;
    let current = true;
    const save = (decision: Decision | null) => current && setRules({ key: rulesKey, decision });
    checkRules(petId, clinicId, forVet, startsAt).then((result) => save(result.ok ? result.data : null), () => save(null));
    return () => {
      current = false;
    };
  }, [rulesKey, petId, clinicId, forVet, startsAt, attempt]);

  // Each kind of visit and each clinic has its own terms, so the tick does not carry over.
  const pickService = (id: string | null) => { setServiceId(id); setSlot(null); setAgreed(false); };
  const pickClinic = (id: string) => { setClinicId(id); pickService(null); setVetId("any"); };
  // The reason, the check and the reminder belong to the pet this page was opened for.
  const same = petId === initial.petId;
  const prefilled = (id: string | null) => (id === initial.petId ? initial.reason : "");
  const pickPet = (id: string) => {
    const linked = pets.find((p) => p.id === id)?.clinic_id;
    setPetId(id);
    setSlot(null);
    if (reason === prefilled(petId)) setReason(prefilled(id));
    if (linked && linked !== clinicId && clinics.some((c) => c.id === linked)) pickClinic(linked);
  };
  const card = clinic.collect_at === "after_visit" ? cards.find((c) => c.clinic_id === clinicId) : undefined;

  const go = (next: Step) => { setStep(next); scrollTo(0, 0); };
  // No answer from the rules engine yet counts as "not allowed".
  const videoBlocked = service?.mode === "video" && (!decision || decision.mode === "IN_PERSON_REQUIRED");
  const closed = clinic.status !== "active";
  const clinicVisit = clinic.services.find((s) => s.mode === "in_person");
  const price = service && f.number(service.price_cents / 100, { style: "currency", currency: service.currency });

  const banner = pet && service?.mode === "video" && (decision ? (
    <RulesBanner decision={decision} action={(videoBlocked || decision.reasons.includes("rx_until_exam")) && clinicVisit ? <Button variant="outline" onClick={() => { pickService(clinicVisit.id); setStep("service"); }}>{t("choose_clinic_visit")}</Button> : null} />
  ) : loaded && (
    <Banner tone="warning" action={<Button variant="outline" onClick={() => { setRules(null); setAttempt(attempt + 1); }}>{t("try_again")}</Button>}>{t("rules_error")}</Banner>
  ));
  const summary = pet && service && slot && (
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
            <Choices legend={t("who")} name="pet" value={petId} onChange={pickPet} options={pets.map((p) => ({ value: p.id, label: p.name }))} />
            <Choices legend={t("clinic")} name="clinic" stacked value={clinicId} onChange={pickClinic} options={clinics.map((c) => ({ value: c.id, label: c.name, note: c.city }))} />
          </Column>
          <Column>
            {closed ? <ClinicClosed clinic={clinic} /> : <Choices
              legend={t("service")}
              name="service"
              stacked
              value={serviceId}
              onChange={pickService}
              options={clinic.services.map((s) => ({ value: s.id, label: s.name, note: t("service_note", { mode: s.mode, minutes: s.duration_min, price: f.number(s.price_cents / 100, { style: "currency", currency: s.currency }) }) }))}
            />}
            {!closed && banner}
            {!closed && clinic.vets.length > 1 && <Choices legend={t("vet")} name="vet" value={vetId} onChange={(v) => { setVetId(v); setSlot(null); }} options={[{ value: "any", label: t("any_vet") }, ...clinic.vets.map((v) => ({ value: v.id, label: v.name }))]} />}
          </Column>
        </Columns>
        <Button className="sm:justify-self-start" disabled={!pet || !service || videoBlocked || closed} onClick={() => go("time")}>{t("choose_time")}</Button>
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
            if (!pet || !reason.trim() || !agreed) return;
            run(() => createBooking({ pet_id: pet.id, clinic_id: clinicId, service_id: service.id, vet_id: slot.vet_id, starts_at: slot.starts_at, check_id: same ? initial.checkId : null, reminder_id: same ? initial.reminderId : null, reason, agreed }), (h) => { setHold(h); go("pay"); });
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
      <Page title={t(clinic.collect_at === "after_visit" ? (card ? "saved_card_title" : "card_title") : "pay_title")}>
        <Columns>
          {summary}
          <Column>
            <HoldTimer until={hold.hold_expires_at} serverNow={serverNow} expired={<Button variant="outline" onClick={() => { setHold(null); setSlot(null); go("time"); }}>{t("other_time")}</Button>}>
              <PaymentForm
                saveOnly={clinic.collect_at === "after_visit"}
                card={card}
                payLabel={clinic.collect_at === "after_visit" ? t(card ? "use_card" : "save_card") : t("pay", { price: price ?? "" })}
                onPay={() => samplePayVisit(hold.visit_id)}
                onPaid={() => go("done")}
              />
              <div><ActionButton variant="ghost" label={t("back")} action={() => releaseHold(hold.visit_id)} onDone={() => { setHold(null); go("details"); }} /></div>
            </HoldTimer>
          </Column>
        </Columns>
      </Page>
    );

  if (step === "done" && pet && service && slot && hold) {
    const ends_at = new Date(Date.parse(slot.starts_at) + service.duration_min * 60_000).toISOString();
    return (
      <Page title={<span role="status" className="flex items-center gap-3"><Check aria-hidden className="size-8 text-primary" strokeWidth={1.5} nonScalingStroke />{t("done_title")}</span>} intro={t("done_intro")}>
        <Columns>
          <Column>
            {summary}
            <div className="grid gap-3 sm:flex">
              <LinkButton href={`/app/visits/${hold.visit_id}`}>{t("see_visit")}</LinkButton>
              <AddToCalendar visit={{ id: hold.visit_id, service_name: service.name, mode: service.mode, starts_at: slot.starts_at, ends_at }} pet={pet.name} clinic={clinic} now={serverNow} />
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
