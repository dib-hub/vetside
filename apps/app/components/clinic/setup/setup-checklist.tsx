"use client";

import { CircleCheckIcon, CircleIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { missingRequiredSteps, SETUP_STEPS } from "@/lib/clinic/setup";
import { RowLink } from "../row-link";
import { useOnboarding } from "./onboarding-context";
import { SetupProgress } from "./setup-progress";

const STEP_TONE = { done: "good", todo: "attention", optional: "neutral" } as const;

export function SetupChecklist() {
  const t = useTranslations();
  const done = useOnboarding()?.done ?? [];
  const next = done.includes("publish") ? undefined : (missingRequiredSteps(done)[0] ?? "publish");

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <SetupProgress done={done.length} />
        {next && (
          <Button asChild>
            <Link href={`/clinic/onboarding/${next}`}>
              {t("setup.next", { step: t(`console.screens.${next}`) })}
            </Link>
          </Button>
        )}
      </div>
      <ol className="divide-y divide-border border-y border-border">
        {SETUP_STEPS.map((step) => {
          const isDone = done.includes(step.key);
          const status = isDone ? "done" : step.isRequired || step.key === "publish" ? "todo" : "optional";
          const Icon = isDone ? CircleCheckIcon : CircleIcon;
          return (
            <li key={step.key} className="flex items-center gap-2">
              <Icon
                aria-hidden
                strokeWidth={1.5}
                className={isDone ? "size-6 shrink-0 text-primary" : "size-6 shrink-0 text-muted-foreground"}
              />
              <div className="min-w-0 flex-1">
                <RowLink
                  href={`/clinic/onboarding/${step.key}`}
                  title={t(`console.screens.${step.key}`)}
                  about={t(step.key === "publish" ? "settings.about.clinic-page" : `settings.about.${step.key}`)}
                >
                  {"phase" in step ? (
                    <StatusBadge tone="neutral">{t("settings.notBuilt")}</StatusBadge>
                  ) : (
                    <StatusBadge tone={STEP_TONE[status]}>{t(`setup.status.${status}`)}</StatusBadge>
                  )}
                </RowLink>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
