import Link from "next/link";
import { useTranslations } from "next-intl";
import { LinkButton } from "@/components/shared/link-button";
import { Money } from "@/components/shared/money";
import { Panel } from "@/components/shared/panel";
import { PhoneLink } from "@/components/shared/phone-link";
import { textLink } from "@/components/shared/text-link";
import type { VisitRow } from "@/lib/owner/queries";
import type { Payment } from "@/lib/owner/types";

/** Keeps the reminder the visit was booked from, and the symptom answers. */
export const bookAgain = (visit: VisitRow, checkId?: string) =>
  `/app/book?pet=${visit.pet_id}&clinic=${visit.clinic_id}${visit.reminder_id ? `&reminder=${visit.reminder_id}` : ""}${checkId ? `&check=${checkId}` : ""}`;

/** For a visit that is over without being completed: what happened, what happened to the money, and what to do next. */
export function VisitEnded({ visit, payments, canBook, checkId }: { visit: VisitRow; payments: Payment[]; canBook: boolean; checkId?: string }) {
  const t = useTranslations("owner.visits");
  const book = useTranslations("owner.book");
  const { clinic, status } = visit;
  const refund = payments.find((p) => p.kind === "refund");
  const paid = payments.find((p) => p.kind === "charge" && p.status === "paid");
  const money = (p: Payment) => ({ clinic: clinic.name, amount: () => <Money key="m" cents={p.amount_cents} currency={p.currency} /> });
  const ended = status === "cancelled" || status === "no_show";

  return (
    <Panel className="grid justify-items-start gap-3">
      {status === "no_show" && <p>{t("ended_missed", { clinic: clinic.name })}</p>}
      {status === "expired" && <p>{book("hold_over")}</p>}
      {!ended && status !== "expired" && <p>{t("ended_over", { clinic: clinic.name })}</p>}
      {ended && refund && <p>{t.rich("ended_refunded", money(refund))}</p>}
      {status === "cancelled" && !refund && <p>{paid ? t.rich("ended_not_refunded", money(paid)) : t("ended_no_charge")}</p>}
      {status === "no_show" && !refund && paid && <p>{t("ended_rule", { percent: clinic.refund_percent, hours: clinic.cancel_cutoff_hours })}</p>}
      {status === "no_show" && <p>{t.rich("ended_call", { phone: () => <PhoneLink key="p" number={clinic.phone} /> })}</p>}
      {ended && (refund || paid) && <Link href="/app/payments" className={textLink}>{t("see_payments")}</Link>}
      {(ended || status === "expired") && canBook && <LinkButton href={bookAgain(visit, checkId)}>{status === "expired" ? book("other_time") : t("book_again")}</LinkButton>}
    </Panel>
  );
}
