"use client";

import { CircleCheckIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { DemoNote } from "@/components/shared/auth/demo-note";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import { missingRequiredSteps, type SetupStepKey } from "@/lib/clinic/setup";
import { ReadOnlyNote, useReadOnly } from "../read-only";
import { useOnboarding } from "./onboarding-context";

/** The required steps that are still open, each with its link. The clinic page cannot be published before they are done. */
export function MissingSteps({ steps }: { steps: SetupStepKey[] }) {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-3">
      <p>{t("setup.publish.missing")}</p>
      <ul className="flex flex-wrap gap-3">
        {steps.map((step) => (
          <li key={step}>
            <Button asChild variant="outline">
              <Link href={`/clinic/onboarding/${step}`}>{t(`console.screens.${step}`)}</Link>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PublishStep() {
  const t = useTranslations();
  const onboarding = useOnboarding();
  const isReadOnly = useReadOnly();
  const done = onboarding?.done ?? [];
  const missing = missingRequiredSteps(done);

  if (done.includes("publish")) return <SetupFinished />;

  return (
    <div className="flex flex-col items-start gap-6">
      {missing.length > 0 ? (
        <MissingSteps steps={missing} />
      ) : (
        <p className="max-w-prose">{t("setup.publish.ready")}</p>
      )}
      {isReadOnly ? (
        <ReadOnlyNote />
      ) : (
        <Button disabled={missing.length > 0} onClick={() => onboarding?.finish("publish")}>
          {t("setup.publish.action")}
        </Button>
      )}
      <DemoNote>
        <p>{t("setup.publish.demo")}</p>
      </DemoNote>
    </div>
  );
}

function SetupFinished() {
  const t = useTranslations();
  const heading = useRef<HTMLHeadingElement>(null);
  // The publish button that had focus is gone.
  useEffect(() => heading.current?.focus(), []);
  return (
    <StateMessage
      icon={CircleCheckIcon}
      heading="h2"
      headingRef={heading}
      title={t("setup.publish.done")}
      body={t("setup.publish.doneAbout")}
    >
      <Button asChild>
        <Link href="/clinic">{t("common.backToToday")}</Link>
      </Button>
    </StateMessage>
  );
}
