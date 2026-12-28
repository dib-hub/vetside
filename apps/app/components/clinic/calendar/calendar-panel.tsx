"use client";

import { BanIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { AvailabilityRule, Clinic, Service, TimeOff, Visit } from "@/lib/clinic/data";
import { dateInZone, timeInZone } from "@/lib/clinic/dates";
import type { Option } from "../filter";
import { SidePanel } from "../side-panel";
import { BlockTimeForm } from "./block-time-form";
import { VisitDetails } from "./visit-details";
import { type Place, VisitForm } from "./visit-form";

export type Panel =
  | { kind: "visit"; visit: Visit }
  | { kind: "book" }
  | { kind: "move"; visit: Visit; start: Place }
  | { kind: "block" }
  | { kind: "blocked"; block: TimeOff };

export type VisitChange = "booked" | "moved" | "cancelled" | "no_show";

/** Everything the calendar does beside itself: a visit, a blocked time, and the forms that change them. */
export function CalendarPanel({
  panel,
  start,
  visits,
  availability,
  timeOff,
  services,
  vets,
  blockableVets,
  clinic,
  canManage,
  canNoShow,
  focusAfter,
  onChange,
  onSaveVisit,
  onBlock,
  onUnblock,
}: {
  panel: Panel | null;
  /** Where a new visit or blocked time starts: what the calendar shows. */
  start: Place;
  visits: Visit[];
  availability: AvailabilityRule[];
  timeOff: TimeOff[];
  services: Service[];
  vets: Option[];
  /** The vets this person may block time for. */
  blockableVets: Option[];
  clinic: Pick<Clinic, "now" | "timezone" | "locations" | "settings">;
  canManage: boolean;
  canNoShow: boolean;
  focusAfter: string;
  onChange: (panel: Panel | null) => void;
  onSaveVisit: (visit: Visit, change: VisitChange) => void;
  onBlock: (block: TimeOff) => void;
  onUnblock: (block: TimeOff) => void;
}) {
  const t = useTranslations("calendar");
  const format = useFormatter();
  const { now, timezone } = clinic;

  /** A visit that should have started cannot keep its time. */
  function placeOf({ startsAt, vetId }: Visit): Place {
    if (Date.parse(startsAt) < Date.parse(now)) return { date: dateInZone(now, timezone), vetId, time: "" };
    return { date: dateInZone(startsAt, timezone), vetId, time: timeInZone(startsAt, timezone) };
  }

  function text(): { title: string; about: string } {
    switch (panel?.kind) {
      case "visit":
        return {
          title: panel.visit.pet.name,
          about: format.dateTime(new Date(panel.visit.startsAt), { dateStyle: "full", timeZone: timezone }),
        };
      case "book":
        return { title: t("book"), about: t("bookAbout") };
      case "move": {
        const values = { pet: panel.visit.pet.name, owner: panel.visit.ownerName };
        return { title: t("moveTitle", values), about: t("moveAbout", values) };
      }
      case "block":
        return { title: t("blockTime"), about: t("blockAbout") };
      case "blocked": {
        const { startsAt, endsAt, vetId } = panel.block;
        const range = format.dateTimeRange(new Date(startsAt), new Date(endsAt), {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: timezone,
        });
        return { title: t("blocked"), about: t("blockedAbout", { vet: vets.find(({ id }) => id === vetId)?.name ?? "", range }) };
      }
      default:
        return { title: "", about: "" };
    }
  }

  return (
    <SidePanel {...text()} isOpen={panel !== null} onClose={() => onChange(null)} focusAfter={focusAfter}>
      {panel?.kind === "visit" && (
        <VisitDetails
          visit={panel.visit}
          vets={vets}
          services={services}
          clinic={clinic}
          canManage={canManage}
          canNoShow={canNoShow}
          onMove={() => onChange({ kind: "move", visit: panel.visit, start: placeOf(panel.visit) })}
          onEnd={(status) => onSaveVisit({ ...panel.visit, status }, status)}
        />
      )}
      {(panel?.kind === "book" || panel?.kind === "move") && (
        <VisitForm
          moving={panel.kind === "move" ? panel.visit : undefined}
          start={panel.kind === "move" ? panel.start : start}
          visits={visits}
          availability={availability}
          timeOff={timeOff}
          services={services}
          vets={vets}
          clinic={clinic}
          onSave={(visit) => onSaveVisit(visit, panel.kind === "move" ? "moved" : "booked")}
        />
      )}
      {panel?.kind === "block" && (
        <BlockTimeForm
          vets={blockableVets}
          vetId={blockableVets.length === 1 ? blockableVets[0].id : start.vetId}
          date={start.date}
          visits={visits}
          timeZone={timezone}
          onSave={onBlock}
        />
      )}
      {panel?.kind === "blocked" && (
        <>
          {panel.block.reason && <p className="wrap-break-word">{panel.block.reason}</p>}
          {blockableVets.some(({ id }) => id === panel.block.vetId) && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="self-start">
                  {t("unblock.open")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent
                title={t("unblock.title")}
                body={t("unblock.body")}
                cancelLabel={t("unblock.keep")}
                confirm={
                  <Button variant="destructive" onClick={() => onUnblock(panel.block)}>
                    <BanIcon aria-hidden strokeWidth={1.5} />
                    {t("unblock.confirm")}
                  </Button>
                }
              />
            </AlertDialog>
          )}
        </>
      )}
    </SidePanel>
  );
}
