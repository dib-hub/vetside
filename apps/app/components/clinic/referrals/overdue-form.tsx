"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { TextField } from "@/components/shared/form-fields";
import { referralOverdueSchema } from "@/lib/clinic/setup-schemas";
import { SetupForm, useFields } from "../setup/setup-form";

/** After how many days without news an open referral is highlighted. */
export function OverdueForm({ days, onSave }: { days: number; onSave: (days: number) => void }) {
  const t = useTranslations("referrals.overdueSetting");
  const form = useForm({
    resolver: zodResolver(referralOverdueSchema),
    defaultValues: { referralOverdueDays: String(days) },
  });
  const field = useFields(form);
  return (
    <section aria-labelledby="overdue-title" className="flex flex-col gap-6">
      <div>
        <h2 id="overdue-title" className="font-display text-xl">
          {t("title")}
        </h2>
        <p className="max-w-prose text-muted-foreground">{t("about")}</p>
      </div>
      <SetupForm form={form} isSecondary onSave={({ referralOverdueDays }) => onSave(referralOverdueDays)}>
        <div className="max-w-xs">
          <TextField label={t("days")} hint={t("daysHint")} inputMode="numeric" {...field("referralOverdueDays")} />
        </div>
      </SetupForm>
    </section>
  );
}
