"use client";

import { ArchiveXIcon, CalendarCheckIcon, PhoneCallIcon, PhoneIcon, SendIcon, UserRoundPenIcon } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { SheetClose } from "@/components/ui/sheet";
import type { Clinic, FollowUp, Template, Visit } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { estimateTotal } from "@/lib/clinic/estimates";
import { isOpen } from "@/lib/clinic/follow-ups";
import { formatPhone } from "@/lib/clinic/phone";
import { takesTime } from "@/lib/clinic/schedule";
import { useMoney } from "../estimates/use-money";
import type { Option } from "../filter";
import { SidePanel } from "../side-panel";
import { type FollowUpItem, NextStep } from "./follow-up-card";
import { CallForm, ChangeForm, CloseForm, LinkForm, MessageForm } from "./follow-up-forms";

export const FOLLOW_UP_ACTIONS = ["call", "message", "link", "change", "close"] as const;
export type FollowUpAction = (typeof FOLLOW_UP_ACTIONS)[number];

const ACTION_ICON = {
  call: PhoneCallIcon,
  message: SendIcon,
  link: CalendarCheckIcon,
  change: UserRoundPenIcon,
  close: ArchiveXIcon,
};

/** One follow-up: what is known, what was done, and one form at a time for what happens next. */
export function FollowUpPanel({
  item,
  action,
  phone,
  staff,
  visits,
  templates,
  clinic,
  viewerId,
  canManage,
  canBook,
  hasDied,
  focusAfter,
  onAction,
  onSave,
  onClose,
}: {
  item: FollowUpItem | null;
  /** The form that is open instead of the details. */
  action: FollowUpAction | null;
  phone: string;
  staff: Option[];
  visits: Visit[];
  templates: Template[];
  clinic: Pick<Clinic, "name" | "now" | "timezone" | "settings">;
  viewerId: string;
  canManage: boolean;
  canBook: boolean;
  hasDied: boolean;
  focusAfter: string;
  onAction: (action: FollowUpAction | null) => void;
  onSave: (item: FollowUpItem, change: Partial<FollowUp>) => void;
  onClose: () => void;
}) {
  const t = useTranslations("followUps");
  const format = useFormatter();
  const money = useMoney();

  const about = item
    ? t("panel.about", {
        total: money(estimateTotal(item.estimate.lines), item.estimate.currency),
        date: format.dateTime(new Date(item.estimate.answeredAt ?? clinic.now), {
          dateStyle: "medium",
          timeZone: clinic.timezone,
        }),
      })
    : "";

  function body() {
    if (!item) return null;
    if (!action) {
      return (
        <Details
          item={item}
          phone={phone}
          staff={staff}
          clinic={clinic}
          hasDied={hasDied}
          onAction={canManage ? onAction : undefined}
        />
      );
    }
    const form = {
      item,
      viewerId,
      clinic,
      onSave: (change: Partial<FollowUp>) => onSave(item, change),
      onBack: () => onAction(null),
    };
    switch (action) {
      case "call":
        return <CallForm {...form} />;
      case "message":
        return <MessageForm {...form} templates={templates} />;
      case "link":
        return <LinkForm {...form} visits={visits} canBook={canBook} />;
      case "change":
        return <ChangeForm {...form} staff={staff} />;
      case "close":
        return <CloseForm {...form} />;
    }
  }

  return (
    <SidePanel
      title={item ? (action ? t("panel.actionTitle", { action: t(`actions.${action}`), pet: item.estimate.petName }) : item.estimate.petName) : ""}
      about={about}
      isOpen={item !== null}
      focusAfter={focusAfter}
      onClose={onClose}
    >
      {body()}
    </SidePanel>
  );
}

const LINK =
  "-mx-2 inline-flex min-h-11 max-w-full items-center gap-2 rounded-sm px-2 text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground";

function Details({
  item: { followUp, estimate, visit },
  phone,
  staff,
  clinic: { now, timezone },
  hasDied,
  onAction,
}: {
  item: FollowUpItem;
  phone: string;
  staff: Option[];
  clinic: Pick<Clinic, "now" | "timezone">;
  hasDied: boolean;
  /** Left out for someone who may only read. */
  onAction?: (action: FollowUpAction) => void;
}) {
  const t = useTranslations("followUps");
  const tReasons = useTranslations("estimates.reasons");
  const tPatients = useTranslations("patients");
  const format = useFormatter();
  const money = useMoney();
  const nameOf = (id: string | null) => staff.find((member) => member.id === id)?.name;
  const { ownerName, declinedReason, currency } = estimate;
  const { stage, closedOn, closeReason, recoveredCents, log } = followUp;
  const day = (date: string) => format.dateTime(new Date(date), { dateStyle: "medium", timeZone: "UTC" });

  function result() {
    if (!closedOn) return null;
    if (stage === "closed_won") {
      return t("panel.won", { amount: money(recoveredCents ?? 0, currency), date: day(closedOn) });
    }
    return t("panel.lost", { date: day(closedOn), reason: closeReason ?? "" });
  }

  const facts = [
    { key: "owner", text: ownerName },
    { key: "reason", text: declinedReason && tReasons(declinedReason) },
    { key: "assignee", text: nameOf(followUp.assigneeId) ?? t("card.unassigned") },
    { key: "result", text: result() },
  ] as const;

  return (
    <>
      <div className="flex flex-col gap-4 text-sm">
        {hasDied && <StatusBadge tone="neutral">{tPatients("deceased")}</StatusBadge>}
        {isOpen(followUp) && (
          <NextStep followUp={followUp} visit={visit} today={dateInZone(now, timezone)} timeZone={timezone} />
        )}
        {stage === "booked" && visit && !takesTime(visit) && <p>{t("panel.visitOff")}</p>}
        <dl className="divide-y divide-border border-y border-border">
          {facts.map(
            ({ key, text }) =>
              text && (
                <div key={key} className="flex justify-between gap-4 py-2">
                  <dt className="shrink-0 text-muted-foreground">{t(`panel.${key}`)}</dt>
                  <dd className="min-w-0 text-right wrap-break-word first-letter:uppercase">{text}</dd>
                </div>
              ),
          )}
        </dl>
        <div className="flex flex-col items-start">
          <a href={`tel:${phone}`} className={LINK}>
            <PhoneIcon aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
            <span className="tabular-nums">{formatPhone(phone)}</span>
          </a>
          <SheetClose asChild>
            <Link href={`/clinic/estimates/${estimate.id}`} className={LINK}>
              {t("panel.estimate")}
            </Link>
          </SheetClose>
        </div>
      </div>

      {onAction && isOpen(followUp) && (
        <section aria-labelledby="follow-up-actions-title" className="flex flex-col gap-3">
          <h3 id="follow-up-actions-title" className="font-medium">
            {t("panel.actions")}
          </h3>
          <div className="grid gap-2">
            {/* No template is meant for an owner whose pet has died. */}
            {FOLLOW_UP_ACTIONS.filter((action) => !hasDied || action !== "message").map((action) => {
              const Icon = ACTION_ICON[action];
              return (
                <Button key={action} variant="outline" className="justify-start" onClick={() => onAction(action)}>
                  <Icon aria-hidden strokeWidth={1.5} />
                  {t(`actions.${action}`)}
                </Button>
              );
            })}
          </div>
          <p className="text-sm text-muted-foreground">{t("panel.wonNote")}</p>
        </section>
      )}

      <section aria-labelledby="follow-up-history-title">
        <h3 id="follow-up-history-title" className="mb-2 font-medium">
          {t("panel.history")}
        </h3>
        {log.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("panel.historyEmpty")}</p>
        ) : (
          <ol className="divide-y divide-border border-y border-border text-sm">
            {log.toReversed().map(({ id, at, byId, kind, note }) => (
              <li key={id} className="flex flex-col gap-1 py-3">
                <span className="font-medium">{t(`panel.log.${kind}`, { template: note })}</span>
                {kind === "call" && <span className="wrap-break-word">{note}</span>}
                <span className="text-muted-foreground tabular-nums">
                  {t("panel.logBy", {
                    name: nameOf(byId) ?? "",
                    time: format.dateTime(new Date(at), {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: timezone,
                    }),
                  })}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
