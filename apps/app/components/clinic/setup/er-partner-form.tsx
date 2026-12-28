"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { TextField } from "@/components/shared/form-fields";
import type { Clinic } from "@/lib/clinic/data";
import { formatPhone } from "@/lib/clinic/phone";
import { erPartnerSchema } from "@/lib/clinic/setup-schemas";
import { SetupForm, useFields } from "./setup-form";

export function ErPartnerForm({ partner }: { partner: Clinic["settings"]["erPartner"] }) {
  const t = useTranslations("setup.erPartner");
  const form = useForm({
    resolver: zodResolver(erPartnerSchema),
    defaultValues: partner
      ? { ...partner, phone: formatPhone(partner.phone) }
      : { name: "", phone: "", address: "" },
  });
  const field = useFields(form);

  return (
    <SetupForm form={form} step="er-partner">
      <div className="grid gap-6 md:grid-cols-2">
        <TextField label={t("name")} {...field("name")} />
        <TextField label={t("phone")} type="tel" {...field("phone")} />
        <div className="md:col-span-2">
          <TextField label={t("address")} {...field("address")} />
        </div>
      </div>
    </SetupForm>
  );
}
