"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Clinic, Service, Visit } from "@/lib/clinic/data";
import { refundCents } from "@/lib/clinic/schedule";

/** Cancels a visit or marks it as a no-show, after saying what the owner gets back. */
export function EndVisitButton({
  visit,
  as,
  services,
  clinic: { now, settings },
  onConfirm,
}: {
  visit: Visit;
  as: "cancelled" | "no_show";
  services: Service[];
  clinic: Pick<Clinic, "now" | "settings">;
  onConfirm: () => void;
}) {
  const t = useTranslations(`endVisit.${as}`);
  const tRefund = useTranslations("endVisit.refund");
  const format = useFormatter();

  // shortcut: reads the price of the service today, use what the owner paid when the calendar and Today get the payments.
  const service = services.find(({ id }) => id === visit.serviceId);
  function refundText() {
    if (!service || service.priceCents === 0) return "";
    if (settings.collect === "after_visit") return tRefund("notPaid");
    const money = (cents: number) => format.number(cents / 100, { style: "currency", currency: service.currency });
    const refund = refundCents(service, settings, visit.startsAt, now);
    const values = { owner: visit.ownerName, refund: money(refund), price: money(service.priceCents) };
    if (refund === service.priceCents) return tRefund("full", values);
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
