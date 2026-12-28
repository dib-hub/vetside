"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { TextField } from "@/components/shared/form-fields";
import type { Clinic } from "@/lib/clinic/data";
import { bookingLimitsSchema } from "@/lib/clinic/setup-schemas";
import { SetupForm, useFields } from "../setup/setup-form";

/** How soon and how far ahead owners can book online. Staff are not held to it. */
export function BookingLimitsForm({ settings }: { settings: Clinic["settings"] }) {
  const t = useTranslations("availability.limits");
  const form = useForm({
    resolver: zodResolver(bookingLimitsSchema),
    defaultValues: { minNoticeHours: String(settings.minNoticeHours), maxDaysAhead: String(settings.maxDaysAhead) },
  });
  const field = useFields(form);
  return (
    <section aria-labelledby="limits-title" className="flex flex-col gap-6">
      <div>
        <h2 id="limits-title" className="font-display text-xl">
          {t("title")}
        </h2>
        <p className="max-w-prose text-muted-foreground">{t("about")}</p>
      </div>
      <SetupForm form={form} isSecondary>
        <div className="grid items-start gap-6 md:grid-cols-2">
          <TextField label={t("notice")} hint={t("noticeHint")} inputMode="numeric" {...field("minNoticeHours")} />
          <TextField label={t("ahead")} hint={t("aheadHint")} inputMode="numeric" {...field("maxDaysAhead")} />
        </div>
      </SetupForm>
    </section>
  );
}
