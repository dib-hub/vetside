"use client";

import { VideoIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { FieldError } from "@/components/shared/form-fields";
import { AlertDialog, AlertDialogContent } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Visit } from "@/lib/clinic/data";
import { useBlocker } from "./use-blocker";

/** Starts and completes the visit. The room and these two steps are for vets only. */
export function VisitActions({
  visit,
  isToday,
  planBlocker,
  examNote,
  onStart,
  onComplete,
}: {
  visit: Visit;
  isToday: boolean;
  planBlocker: string | null;
  /** What completing the visit means for the relationship, when there is something to say. */
  examNote: "noExam" | "videoExam" | null;
  onStart: () => void;
  onComplete: () => void;
}) {
  const t = useTranslations("visit.actions");
  const [isAsking, setIsAsking] = useState(false);
  const blocker = useBlocker(planBlocker);
  const [done, setDone] = useState<"started" | "completed" | null>(null);
  const mainButton = useRef<HTMLButtonElement>(null);
  const message = useRef<HTMLParagraphElement>(null);

  const canStart = isToday && (visit.status === "booked" || visit.status === "checked_in");
  const isRunning = visit.status === "in_progress";
  // The vet lets an owner in from the room, and that starts the visit.
  const ownerWaits = visit.mode === "video" && visit.status === "checked_in";
  const pet = visit.pet.name;

  return (
    <div className="flex flex-col gap-3">
      {(canStart || isRunning) && (
        <div className="flex flex-wrap gap-3">
          {!ownerWaits && (
            <Button
              ref={mainButton}
              onClick={() => {
                if (canStart) {
                  onStart();
                  setDone("started");
                  return;
                }
                setIsAsking(!blocker.isBlocked());
              }}
            >
              {t(canStart ? "start" : "complete")}
            </Button>
          )}
          {visit.mode === "video" && (
            <Button variant={ownerWaits ? "default" : "outline"} asChild>
              <Link href={`/clinic/visits/${visit.id}/room`}>
                <VideoIcon aria-hidden strokeWidth={1.5} />
                {t("room")}
              </Link>
            </Button>
          )}
        </div>
      )}
      <p ref={message} tabIndex={-1} role="status" className="text-sm outline-none empty:sr-only">
        {done && t(done, { pet })}
      </p>
      {blocker.shown && <FieldError>{blocker.shown}</FieldError>}

      <AlertDialog open={isAsking} onOpenChange={setIsAsking}>
        <AlertDialogContent
          title={t("confirm.title", { pet })}
          body={[t(visit.ownerSummaryStatus === "sent" ? "confirm.sent" : "confirm.body"), examNote && t(`confirm.${examNote}`)]
            .filter(Boolean)
            .join(" ")}
          cancelLabel={t("confirm.cancel")}
          confirm={
            <Button
              onClick={() => {
                onComplete();
                setDone("completed");
              }}
            >
              {t("complete")}
            </Button>
          }
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            // The button is gone when the visit is complete.
            (mainButton.current ?? message.current)?.focus();
          }}
        />
      </AlertDialog>
    </div>
  );
}
