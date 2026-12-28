"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { PatientField } from "../calendar/patient-field";

/** The first question when the referral does not start from a visit or a patient. */
export function ReferralPatientPicker() {
  const t = useTranslations("referrals.form");
  const router = useRouter();
  const search = useRef<HTMLInputElement>(null);
  const isChanging = useSearchParams().has("change");

  // The link that was clicked is gone with the form.
  useEffect(() => {
    if (isChanging) search.current?.focus();
  }, [isChanging]);

  return (
    <section aria-labelledby="patient-title" className="flex flex-col gap-4">
      <h2 id="patient-title" className="font-display text-xl">
        {t("choosePatient")}
      </h2>
      <PatientField
        patient={null}
        searchRef={search}
        onChange={(patient) => patient && router.replace(`/clinic/referrals/new?patient=${patient.id}&picked=1`)}
      />
    </section>
  );
}
