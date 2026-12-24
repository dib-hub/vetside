"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { missingRequiredSteps, type SetupStepKey } from "@/lib/clinic/setup";
import { useReadOnly } from "../read-only";
import { useSetupSteps } from "./onboarding-context";
import { MissingSteps } from "./publish-step";

/** Whether the clinic page is public, and the button that changes it. */
export function PublishCard({
  slug,
  savedSteps,
  hasChanges,
}: {
  slug: string;
  savedSteps: SetupStepKey[];
  /** Something in the form is not saved yet. */
  hasChanges: boolean;
}) {
  const t = useTranslations("clinicPage.publish");
  const tSetup = useTranslations("setup.publish");
  const isReadOnly = useReadOnly();
  const [done, setStep] = useSetupSteps(savedSteps);
  const [wasChanged, setWasChanged] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const wasConfirmed = useRef(false);
  const isPublished = done.includes("publish");
  const missing = missingRequiredSteps(done);

  // The button that was pressed is replaced by its opposite, so the focus goes to the title.
  function setPublished(next: boolean) {
    setStep("publish", next);
    setWasChanged(true);
    heading.current?.focus();
  }

  return (
    <section
      aria-labelledby="publish-title"
      className="flex flex-col items-start gap-4 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-6"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 ref={heading} id="publish-title" tabIndex={-1} className="font-display text-xl outline-none">
          {t("title")}
        </h2>
        <StatusBadge tone={isPublished ? "good" : "neutral"}>{t(isPublished ? "published" : "unpublished")}</StatusBadge>
      </div>
      <div className="text-sm">
        <p className="wrap-break-word">{t("address", { path: `/c/${slug}` })}</p>
        <p className="text-muted-foreground">{t("demo")}</p>
      </div>
      <p role="status" className="text-sm empty:sr-only">
        {wasChanged && t(isPublished ? "nowPublished" : "nowUnpublished")}
      </p>
      {!isPublished && missing.length > 0 && <MissingSteps steps={missing} />}
      {!isReadOnly && hasChanges && <p className="text-sm">{t(isPublished ? "unsaved" : "unsavedOffline")}</p>}
      {!isReadOnly && !isPublished && (
        <Button variant="outline" disabled={missing.length > 0} onClick={() => setPublished(true)}>
          {tSetup("action")}
        </Button>
      )}
      {!isReadOnly && isPublished && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline">{t("unpublish")}</Button>
          </AlertDialogTrigger>
          <AlertDialogContent
            title={t("confirm.title")}
            body={t("confirm.body")}
            cancelLabel={t("confirm.cancel")}
            confirm={
              <Button
                variant="destructive"
                onClick={() => {
                  wasConfirmed.current = true;
                  setPublished(false);
                }}
              >
                {t("confirm.action")}
              </Button>
            }
            onCloseAutoFocus={(event) => {
              if (!wasConfirmed.current) return;
              wasConfirmed.current = false;
              event.preventDefault();
              heading.current?.focus();
            }}
          />
        </AlertDialog>
      )}
    </section>
  );
}
