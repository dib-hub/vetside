"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Clinic, Visit } from "@/lib/clinic/data";
import { refundCents } from "@/lib/clinic/schedule";
import { useMoney } from "./use-money";

/** Cancels a visit or marks it as a no-show, after saying what the owner gets back. */
export function EndVisitButton({
  visit,
  as,
  clinic: { now, settings },
  onConfirm,
}: {
  visit: Visit;
  as: "cancelled" | "no_show";
  clinic: Pick<Clinic, "now" | "settings">;
  onConfirm: () => void;
}) {
  const t = useTranslations(`endVisit.${as}`);
  const tRefund = useTranslations("endVisit.refund");
  const money = useMoney();

  // shortcut: does not know what the owner paid, name that amount when the calendar and Today get the payments.
  function refundText() {
    const { priceCents, currency } = visit;
    if (priceCents === 0) return "";
    const refund = refundCents(visit, settings, now);
    const values = { owner: visit.ownerName, refund: money(refund, currency), price: money(priceCents, currency) };
    if (refund === priceCents) return tRefund("full", values);
    return tRefund(refund === 0 ? "none" : "part", values);
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline">
          {t("open")}
          <span className="sr-only"> {visit.pet.name}</span>
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent
        title={t("title", { pet: visit.pet.name })}
        body={`${t("body")} ${refundText()}`.trim()}
        cancelLabel={t("keep")}
        confirm={
          <Button variant="destructive" onClick={onConfirm}>
            <TriangleAlertIcon aria-hidden strokeWidth={1.5} />
            {t("confirm")}
          </Button>
        }
      />
    </AlertDialog>
  );
}
