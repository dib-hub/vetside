"use client";

import { useState } from "react";
import { Check, Circle, Star, Video } from "lucide-react";
import { cn } from "cn";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cancelVisit, rateVisit, rescheduleVisit, samplePayVisit } from "@/lib/actions/owner";
import { canChange, canJoin, isUpcoming, showPhone } from "@repo/core/owner/logic";
import type { VisitRow } from "@/lib/owner/queries";
import type { Clinic, Slot, Visit } from "@/lib/owner/types";
import { CameraCheck } from "./camera-check";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { HoldTimer } from "./hold-timer";
import { aria, Field } from "@/components/shared/field";
import { LinkButton } from "@/components/shared/link-button";
import { List } from "@/components/shared/list";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { Section } from "@/components/shared/section";
import { PaymentForm } from "./payment-form";
import { SlotPicker } from "./slot-picker";
import { useNow } from "@/components/shared/use-now";
import { useRun } from "@/components/shared/use-run";

/** Only appears when the room is open. Made for the dark part of a page. */
export function JoinButton({ visit, serverNow }: { visit: Visit; serverNow: number }) {
  const t = useTranslations("owner.visits");
  const now = useNow(serverNow, 5000);
  if (visit.mode !== "video" || !isUpcoming(visit, now)) return null;
  if (canJoin(visit, now)) return <LinkButton variant="light" href={`/app/visits/${visit.id}/room`} className="max-sm:w-full"><Video aria-hidden strokeWidth={1.5} />{t("join")}</LinkButton>;
  return <p className="text-inverse-foreground/80">{t("join_later")}</p>;
}

export function Countdown({ startsAt, serverNow }: { startsAt: string; serverNow: number }) {
  const t = useTranslations("owner.visits");
  const f = useFormatter();
  const now = useNow(serverNow, 1000);
  return (
    <p className="font-display text-5xl leading-14 tracking-[-0.02em] lining-nums xl:text-[4rem] xl:leading-18">
      {Date.parse(startsAt) <= now ? t("started") : t("starts", { when: f.relativeTime(new Date(startsAt), { now: new Date(now) }) })}
    </p>
  );
}

export function VisitChecklist({ visit }: { visit: Visit }) {
  const t = useTranslations("owner.visits");
  const [tested, setTested] = useState(false);
  const row = (done: boolean, text: string, action?: React.ReactNode) => (
    <li className="flex min-h-14 flex-wrap items-center gap-3 py-4">
      {done ? <Check aria-hidden className="size-5 text-primary" strokeWidth={1.5} /> : <Circle aria-hidden className="size-5 text-input" strokeWidth={1.5} />}
      <span className="flex-1">{text}<span className="sr-only">, {t(done ? "is_done" : "is_open")}</span></span>
      {action}
    </li>
  );
  return (
    <Section title={t("get_ready")}>
      <List>
        {row(visit.intake_done, t("check_intake"), !visit.intake_done && <LinkButton variant="outline" href={`/app/check?visit=${visit.id}`}>{t("answer")}</LinkButton>)}
        {row(visit.photos > 0, t("check_photos", { count: visit.photos }))}
        {visit.mode === "video" && row(tested, t("check_camera"), !tested && (
          <Dialog>
            <DialogTrigger asChild><Button variant="outline">{t("test")}</Button></DialogTrigger>
            <DialogContent title={t("check_camera")}>
              <CameraCheck onWorking={() => setTested(true)} />
            </DialogContent>
          </Dialog>
        ))}
      </List>
    </Section>
  );
}

export function PayVisit({ visit, serverNow }: { visit: VisitRow; serverNow: number }) {
  const t = useTranslations("owner.book");
  const f = useFormatter();
  const later = visit.clinic.collect_at === "after_visit";
  return (
    <Section title={t(later ? "card_title" : "pay_title")}>
      <HoldTimer until={visit.hold_expires_at ?? visit.starts_at} serverNow={serverNow} expired={<LinkButton variant="outline" href={`/app/book?pet=${visit.pet_id}&clinic=${visit.clinic_id}`}>{t("other_time")}</LinkButton>}>
        <PaymentForm
          saveOnly={later}
          payLabel={later ? t("save_card") : t("pay", { price: f.number(visit.price_cents / 100, { style: "currency", currency: visit.currency }) })}
          onPay={() => samplePayVisit(visit.id)}
        />
      </HoldTimer>
    </Section>
  );
}

/** A charge after the visit that did not go through. */
export function PayOwed({ visit, amountCents, currency }: { visit: VisitRow; amountCents: number; currency: string }) {
  const t = useTranslations("owner.book");
  const f = useFormatter();
  return (
    <Section title={t("owed_title")}>
      <p className="max-w-lg">{t("owed_body", { clinic: visit.clinic.name })}</p>
      <PaymentForm payLabel={t("pay", { price: f.number(amountCents / 100, { style: "currency", currency }) })} onPay={() => samplePayVisit(visit.id)} />
    </Section>
  );
}

export function ChangeVisit({ visit, clinic, tz, serverNow }: { visit: Visit; clinic: Clinic; tz: string; serverNow: number }) {
  const t = useTranslations("owner.visits");
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState<Slot | null>(null);
  const { run, pending, error } = useRun();
  const unpaid = visit.status === "pending_payment";
  if (!unpaid && !canChange(visit, clinic.cancel_cutoff_hours, serverNow))
    return <p className="text-sm text-muted-foreground">{t("too_late", { hours: clinic.cancel_cutoff_hours, phone: showPhone(clinic.phone) })}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {!unpaid && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button variant="outline">{t("move")}</Button></DialogTrigger>
          <DialogContent title={t("move_title")}>
            <SlotPicker clinic={clinic} serviceId={visit.service_id} vetId={visit.vet_id} tz={tz} value={slot} onChange={setSlot} />
            <ActionError error={error} />
            <Button disabled={!slot || pending} onClick={() => slot && run(() => rescheduleVisit(visit.id, slot.starts_at), () => { setOpen(false); setSlot(null); }, t("moved"))}>{t("move_confirm")}</Button>
          </DialogContent>
        </Dialog>
      )}
      <ConfirmButton label={t("cancel")} title={t("cancel_title")} body={t(unpaid ? "cancel_unpaid" : clinic.collect_at === "booking" ? "cancel_refund" : "cancel_free", { clinic: clinic.name, percent: clinic.refund_percent })} confirm={t("cancel_confirm")} action={() => cancelVisit(visit.id)} />
    </div>
  );
}

export function RateVisit({ visitId, vet, rating }: { visitId: string; vet: string; rating: Visit["rating"] }) {
  const t = useTranslations("owner.visits");
  const [stars, setStars] = useState(rating?.stars ?? 0);
  const [comment, setComment] = useState(rating?.comment ?? "");
  const { run, pending, error } = useRun();
  if (rating) return <Panel role="status">{t("rated", { stars: rating.stars })}</Panel>;
  return (
    <Section title={t("rate", { vet })}>
      <Panel className="grid gap-4">
        <fieldset>
          <legend className="mb-2 text-sm text-muted-foreground">{t("rate_private")}</legend>
          <div className="flex">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="relative grid size-11 cursor-pointer place-items-center rounded-lg has-focus-visible:outline-2 has-focus-visible:outline-ring">
                <input type="radio" name="stars" checked={stars === n} onChange={() => setStars(n)} className="sr-only" />
                <span className="sr-only">{t("stars", { count: n })}</span>
                <Star aria-hidden className={cn("size-7", n <= stars ? "fill-primary text-primary" : "text-input")} strokeWidth={1.5} />
              </label>
            ))}
          </div>
        </fieldset>
        <Field id="comment" label={t("comment")}><Textarea {...aria("comment")} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
        <ActionError error={error} />
        <Button variant="outline" className="sm:justify-self-start" disabled={!stars || pending} onClick={() => run(() => rateVisit(visitId, stars, comment.trim()))}>{t("send_rating")}</Button>
      </Panel>
    </Section>
  );
}
