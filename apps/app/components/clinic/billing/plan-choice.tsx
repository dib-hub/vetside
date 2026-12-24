"use client";

import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { StatusBadge } from "@/components/shared/status-badge";
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { switchDemoPlan } from "@/lib/actions/clinic/switch-demo-plan";
import { GROWTH_SCREENS, PLANS, type PlanName } from "@/lib/clinic/subscription";

const FEATURES = {
  starter: ["booking", "intake", "visits", "patients", "contact"],
  growth: GROWTH_SCREENS,
} as const;

/** What each plan has, and the change to the other one. */
export function PlanChoice({
  plan,
  locationCount,
  canChange,
  isTrial,
}: {
  plan: PlanName;
  locationCount: number;
  canChange: boolean;
  isTrial: boolean;
}) {
  const t = useTranslations("billing");
  const heading = useRef<HTMLHeadingElement>(null);
  const wasConfirmed = useRef(false);
  const [changedTo, setChangedTo] = useState<PlanName | null>(null);
  const [isPending, startTransition] = useTransition();

  // shortcut: switches the demo to the other plan, change the Stripe subscription when the backend exists.
  function change(next: PlanName) {
    wasConfirmed.current = true;
    startTransition(async () => {
      await switchDemoPlan(next === "growth" ? "growth_paid" : "starter");
      setChangedTo(next);
    });
  }

  return (
    <section aria-labelledby="plans-title" className="flex flex-col gap-4">
      <h2 ref={heading} id="plans-title" tabIndex={-1} className="font-display text-xl outline-none">
        {t("compare.title")}
      </h2>
      <p role="status" className="text-sm empty:sr-only">
        {changedTo === plan && t("change.done", { plan: t(`plans.${plan}`) })}
      </p>
      {!canChange && <p className="text-sm">{t("compare.settleFirst")}</p>}
      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        {PLANS.map((name) => (
          <section
            key={name}
            aria-labelledby={`plan-${name}`}
            className="flex flex-col items-start gap-4 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-6"
          >
            <div className="flex min-h-7 w-full flex-wrap items-center justify-between gap-3">
              <h3 id={`plan-${name}`} className="font-display text-xl">
                {t(`plans.${name}`)}
              </h3>
              {name === plan && <StatusBadge tone="good">{t("compare.current")}</StatusBadge>}
            </div>
            <p className="text-sm">{t("compare.price", { price: t("compare.placeholder") })}</p>
            {name === "growth" && (
              <p className="text-sm font-medium">{t("compare.everythingIn", { plan: t("plans.starter") })}</p>
            )}
            <ul className="flex flex-col gap-2">
              {FEATURES[name].map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <CheckIcon aria-hidden strokeWidth={1.5} className="mt-1 size-4 shrink-0 text-primary" />
                  {t(`features.${feature}`)}
                </li>
              ))}
            </ul>
            {name !== plan && canChange && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" disabled={isPending} className="mt-auto">
                    {t("change.action", { plan: t(`plans.${name}`) })}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent
                  title={t("change.title", { plan: t(`plans.${name}`) })}
                  body={[
                    name === "growth" ? t("change.toGrowth", { count: locationCount }) : t("change.toStarter"),
                    ...(isTrial ? [t("change.endsTrial")] : []),
                  ].join(" ")}
                  cancelLabel={t("change.cancel", { plan: t(`plans.${plan}`) })}
                  confirm={<Button onClick={() => change(name)}>{t("change.action", { plan: t(`plans.${name}`) })}</Button>}
                  onCloseAutoFocus={(event) => {
                    // The button that opened this moves to the other plan.
                    if (!wasConfirmed.current) return;
                    wasConfirmed.current = false;
                    event.preventDefault();
                    heading.current?.focus();
                  }}
                />
              </AlertDialog>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
