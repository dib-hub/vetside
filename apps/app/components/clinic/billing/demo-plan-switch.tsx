"use client";

import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";
import { SelectField } from "@/components/shared/form-fields";
import { switchDemoPlan } from "@/lib/actions/clinic/switch-demo-plan";
import { DEMO_PLANS, type DemoPlan } from "@/lib/clinic/subscription";

/** Shows the console in another state of the plan. Delete it with the demo. */
export function DemoPlanSwitch({ current }: { current: DemoPlan }) {
  const t = useTranslations("billing.demo");
  const [chosen, setChosen] = useOptimistic(current);
  const [wasChanged, setWasChanged] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex w-full max-w-sm flex-col gap-2" aria-busy={isPending}>
      <SelectField
        label={t("label")}
        hint={t("hint")}
        value={chosen}
        onChange={({ target }) =>
          startTransition(async () => {
            const next = DEMO_PLANS.find((state) => state === target.value) ?? DEMO_PLANS[0];
            setChosen(next);
            await switchDemoPlan(next);
            setWasChanged(true);
          })
        }
      >
        {DEMO_PLANS.map((state) => (
          <option key={state} value={state}>
            {t(`states.${state}`)}
          </option>
        ))}
      </SelectField>
      <p role="status" className="empty:sr-only">
        {wasChanged && !isPending && t("done", { state: t(`states.${current}`) })}
      </p>
    </div>
  );
}
