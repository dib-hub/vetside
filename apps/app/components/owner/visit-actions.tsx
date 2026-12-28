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
import type { CheckIn, Clinic, SavedCard, Slot, Visit } from "@/lib/owner/types";
import { CameraCheck } from "./camera-check";
import { useCameraTested } from "./camera-tested";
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
import { bookAgain } from "./visit-ended";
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

export function VisitChecklist({ visit, clinic, check }: { visit: Visit; clinic: string; check: Pick<CheckIn, "question"> & { photos: number } | null }) {
  const t = useTranslations("owner.visits");
  const tested = useCameraTested(visit.id);
  const answer = (label: string) => <LinkButton variant="outline" href={`/app/check?visit=${visit.id}`}>{label}</LinkButton>;
  const row = (done: boolean, text: React.ReactNode, action?: React.ReactNode) => (
    <li className="flex min-h-14 flex-wrap items-center gap-3 py-4">
      {done ? <Check aria-hidden className="size-5 text-primary" strokeWidth={1.5} /> : <Circle aria-hidden className="size-5 text-input" strokeWidth={1.5} />}
      <span className="flex-1 basis-48">{text}<span className="sr-only">, {t(done ? "is_done" : "is_open")}</span></span>
      {action}
    </li>
  );
  return (
    <Section title={t("get_ready")}>
      <List>
        {check?.question
          ? row(false, <>{t("more_info", { clinic })}<span className="block text-muted-foreground wrap-anywhere">{check.question}</span></>, answer(t("add_answers")))
          : row(Boolean(check), t("check_intake"), !check && answer(t("answer")))}
        {row(Boolean(check?.photos), t("check_photos", { count: check?.photos ?? 0 }))}
        {visit.mode === "video" && row(tested, t("check_camera"), (
          <Dialog>
            <DialogTrigger asChild><Button variant="outline">{t("test")}</Button></DialogTrigger>
            <DialogContent title={t("check_camera")}>
              <CameraCheck visitId={visit.id} />
            </DialogContent>
          </Dialog>
        ))}
      </List>
    </Section>
  );
}

export function PayVisit({ visit, card, checkId, serverNow }: { visit: VisitRow; card?: SavedCard; checkId?: string; serverNow: number }) {
  const t = useTranslations("owner.book");
  const f = useFormatter();
  const later = visit.clinic.collect_at === "after_visit";
  return (
    <Section title={t(later ? (card ? "saved_card_title" : "card_title") : "pay_title")}>
      <HoldTimer until={visit.hold_expires_at ?? visit.starts_at} serverNow={serverNow} expired={<LinkButton variant="outline" href={bookAgain(visit, checkId)}>{t("other_time")}</LinkButton>}>
        <PaymentForm
          saveOnly={later}
          card={later ? card : undefined}
          payLabel={later ? t(card ? "use_card" : "save_card") : t("pay", { price: f.number(visit.price_cents / 100, { style: "currency", currency: visit.currency }) })}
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

export function ChangeVisit({ visit, clinic, tz, serverNow }: { visit: VisitRow; clinic: Clinic; tz: string; serverNow: number }) {
  const t = useTranslations("owner.visits");
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState<Slot | null>(null);
  const { run, pending, error } = useRun();
  const unpaid = visit.status === "pending_payment";
  if (!unpaid && !canChange(visit, clinic.cancel_cutoff_hours, serverNow))
    return <p className="text-sm text-muted-foreground">{t("too_late", { hours: clinic.cancel_cutoff_hours, phone: showPhone(clinic.phone) })}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {!unpaid && clinic.status === "active" && !visit.pet.deceased_at && (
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
  const common = useTranslations("shared.common");
  const [stars, setStars] = useState(rating?.stars ?? 0);
  const [comment, setComment] = useState(rating?.comment ?? "");
  const [editing, setEditing] = useState(false);
  const { run, pending, error } = useRun();
  if (rating && !editing)
    return (
      <Panel role="status" className="grid justify-items-start gap-3">
        <p>{t("rated", { stars: rating.stars })}</p>
        {rating.comment && <p className="wrap-anywhere whitespace-pre-line text-muted-foreground">{rating.comment}</p>}
        <Button variant="outline" onClick={() => { setStars(rating.stars); setComment(rating.comment); setEditing(true); }}>{t("rate_change")}</Button>
      </Panel>
    );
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
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={!stars || pending} onClick={() => run(() => rateVisit(visitId, stars, comment.trim()), () => setEditing(false))}>{t("send_rating")}</Button>
          {editing && <Button variant="ghost" onClick={() => setEditing(false)}>{common("go_back")}</Button>}
        </div>
      </Panel>
    </Section>
  );
}
