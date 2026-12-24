import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { FieldError } from "@/components/shared/form-fields";
import { PROTOCOL_TONE, StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Protocol } from "@/lib/clinic/data";
import type { ReminderData } from "@/lib/clinic/reminder-data";
import { ApprovalStamp } from "../approval-stamp";
import { useBlocker } from "../visits/use-blocker";

/** Whether a protocol is live. Anyone who drafts protocols can stop one; only a vet approves it or starts it again. */
export function ProtocolApproval({
  protocol,
  hasChanges,
  onSave,
  people,
  clinic,
  viewer,
}: Pick<ReminderData, "people" | "clinic" | "viewer"> & {
  protocol: Protocol;
  hasChanges: boolean;
  onSave: (protocol: Protocol) => void;
}) {
  const t = useTranslations();
  const heading = useRef<HTMLHeadingElement>(null);
  const [message, setMessage] = useState<"wasApproved" | "wasPaused" | "wasResumed" | null>(null);
  const blocker = useBlocker(hasChanges ? t("reminders.approval.saveFirst") : null);
  const { status, approvedAt, approvedById } = protocol;
  const about = {
    draft: viewer.canApprove ? "vet" : "notVet",
    active: "active",
    paused: viewer.canApprove ? "paused" : "pausedNotVet",
  } as const;

  function approve() {
    if (blocker.isBlocked()) return;
    onSave({ ...protocol, status: "active", approvedById: viewer.id, approvedAt: clinic.now, countsFrom: protocol.countsFrom ?? clinic.now });
    setMessage("wasApproved");
    // The button goes away.
    heading.current?.focus();
  }

  function toggle() {
    onSave({ ...protocol, status: status === "active" ? "paused" : "active" });
    setMessage(status === "active" ? "wasPaused" : "wasResumed");
    // For anyone but a vet the button goes away.
    if (!viewer.canApprove) heading.current?.focus();
  }

  return (
    <section
      aria-labelledby="approval-title"
      className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-6"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="approval-title" ref={heading} tabIndex={-1} className="scroll-mt-20 font-medium outline-none">
          {t("reminders.approval.title")}
        </h2>
        <StatusBadge tone={PROTOCOL_TONE[status]}>{t(`status.protocol.${status}`)}</StatusBadge>
      </div>
      {approvedAt && (
        <ApprovalStamp by={people.find(({ id }) => id === approvedById)?.name ?? ""} at={approvedAt} timeZone={clinic.timeZone} />
      )}
      <p>{t(`reminders.approval.${about[status]}`)}</p>
      {status === "draft"
        ? viewer.canApprove && (
            <Button key="approve" className="self-start" onClick={approve}>
              {t("reminders.approval.approve")}
            </Button>
          )
        : (status === "active" ? viewer.canDraft : viewer.canApprove) && (
            <Button key="toggle" variant="outline" className="self-start" onClick={toggle}>
              {t(status === "active" ? "reminders.approval.pause" : "reminders.approval.resume")}
            </Button>
          )}
      {blocker.shown && <FieldError>{blocker.shown}</FieldError>}
      <p role="status" className="text-sm empty:sr-only">
        {message && status !== "draft" && t(`reminders.approval.${message}`)}
      </p>
    </section>
  );
}
