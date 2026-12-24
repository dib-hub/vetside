"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { ChoiceField, FieldError, FieldGroup, TextareaField, TextField } from "@/components/shared/form-fields";
import { AlertDialog, AlertDialogContent } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { RecordItem, Referral, ReferralClinic } from "@/lib/clinic/data";
import { REFERRAL_LINK_DAYS, REFERRAL_URGENCIES } from "@/lib/clinic/referrals";
import { OTHER_CLINIC, referralFormSchema } from "@/lib/clinic/setup-schemas";
import { useFields } from "../setup/setup-form";
import { useTabList } from "../tab-data";

export function ReferralForm({
  patient,
  visitId,
  clinics,
  records,
  tickedIds,
  unconfirmedCount,
  viewerId,
  now,
}: {
  patient: Pick<Referral, "pet" | "ownerName"> & { id: string };
  visitId: string | null;
  clinics: ReferralClinic[];
  /** Confirmed ones only. */
  records: Pick<RecordItem, "id" | "kind" | "name" | "date">[];
  tickedIds: string[];
  unconfirmedCount: number;
  viewerId: string;
  now: string;
}) {
  const t = useTranslations("referrals.form");
  const tUrgency = useTranslations("referrals");
  const tKinds = useTranslations("patients.kinds");
  const format = useFormatter();
  const router = useRouter();
  const sendButton = useRef<HTMLButtonElement>(null);
  const clinicSearch = useRef<HTMLInputElement>(null);
  const wasPicked = useSearchParams().has("picked");
  const [, saveReferral] = useTabList<Referral>("referrals", []);
  const [clinicQuery, setClinicQuery] = useState("");
  const [toConfirm, setToConfirm] = useState<Referral | null>(null);
  const form = useForm({
    resolver: zodResolver(referralFormSchema),
    defaultValues: { clinicId: "", clinicName: "", email: "", reason: "", recordIds: tickedIds },
  });
  const field = useFields(form);

  // The list the patient was picked from is gone.
  useEffect(() => {
    if (wasPicked) clinicSearch.current?.focus();
  }, [wasPicked]);

  const clinicId = useWatch({ control: form.control, name: "clinicId" });
  const urgencyError = field("urgency").error;
  const clinicError = field("clinicId").error;

  const words = clinicQuery.toLowerCase().split(/\s+/).filter(Boolean);
  const found = clinics.filter(({ name, specialty }) =>
    words.every((word) => `${name} ${specialty}`.toLowerCase().includes(word)),
  );
  // The chosen clinic stays in sight, so nobody sends to one they cannot see.
  const shown = clinics.filter((clinic) => clinic.id === clinicId || found.includes(clinic));

  function check({ clinicName, email, recordIds, ...values }: ReturnType<typeof referralFormSchema.parse>) {
    const clinic = clinics.find(({ id }) => id === values.clinicId) ?? { name: clinicName, email };
    setToConfirm({
      id: crypto.randomUUID(),
      direction: "outgoing",
      clinic: { name: clinic.name, email: clinic.email },
      patientId: patient.id,
      visitId,
      pet: patient.pet,
      ownerName: patient.ownerName,
      reason: values.reason,
      urgency: values.urgency,
      records: records.filter(({ id }) => recordIds.includes(id)).map(({ kind, name, date }) => ({ kind, name, date })),
      history: [{ status: "sent", at: now, byId: viewerId, note: "" }],
    });
  }

  // shortcut: keeps the referral in this tab, make the link and send the email in a server action when the backend exists.
  function send() {
    if (!toConfirm) return;
    saveReferral(toConfirm);
    // Next keeps this page in memory, and the next referral must start empty.
    form.reset();
    setClinicQuery("");
    router.push(`/clinic/referrals/${toConfirm.id}?new=1`);
  }

  return (
    <form noValidate method="post" onSubmit={form.handleSubmit(check)} className="flex flex-col gap-8">
      <Link
        href="/clinic/referrals/new?change=1"
        className="-mt-4 inline-flex min-h-11 w-fit items-center rounded-sm text-sm font-medium text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
      >
        {t("otherPatient")}
      </Link>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <FieldGroup legend={t("clinic")} className="flex flex-col gap-4">
            <TextField
              ref={clinicSearch}
              label={t("clinicSearch")}
              hint={t("clinicSearchHint")}
              type="search"
              autoComplete="off"
              value={clinicQuery}
              onChange={(event) => setClinicQuery(event.target.value)}
              // Enter must not send the half-filled form.
              onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
            />
            <p role="status" className="text-sm text-muted-foreground">
              {t("clinicsShown", { count: found.length })}
            </p>
            <div className="flex flex-col divide-y divide-border border-y border-border">
              {shown.map(({ id, name, specialty, email }) => (
                <ChoiceField
                  key={id}
                  type="radio"
                  value={id}
                  label={name}
                  hint={t("clinicHint", { specialty, email })}
                  {...form.register("clinicId")}
                />
              ))}
              <ChoiceField
                type="radio"
                value={OTHER_CLINIC}
                label={t("otherClinic")}
                hint={t("otherClinicHint")}
                {...form.register("clinicId")}
              />
            </div>
          </FieldGroup>
          {clinicError && <FieldError>{clinicError}</FieldError>}
        </div>
        {clinicId === OTHER_CLINIC && (
          <div className="grid items-start gap-6 sm:grid-cols-2">
            <TextField label={t("clinicName")} maxLength={100} autoComplete="off" {...field("clinicName")} />
            <TextField label={t("email")} type="email" autoComplete="off" {...field("email")} />
          </div>
        )}
      </div>

      <TextareaField label={t("reason")} hint={t("reasonHint")} rows={5} maxLength={2000} {...field("reason")} />

      <div className="flex flex-col gap-2">
        <FieldGroup legend={t("urgency")} className="flex flex-col">
          {REFERRAL_URGENCIES.map((urgency) => (
            <ChoiceField
              key={urgency}
              type="radio"
              value={urgency}
              label={tUrgency(`urgency.${urgency}`)}
              hint={tUrgency(`urgencyHints.${urgency}`)}
              {...form.register("urgency")}
            />
          ))}
        </FieldGroup>
        {urgencyError && <FieldError>{urgencyError}</FieldError>}
      </div>

      <div className="flex flex-col gap-3">
        {records.length > 0 ? (
          <FieldGroup
            legend={t("records")}
            hint={t("recordsHint")}
            className="flex flex-col divide-y divide-border border-y border-border"
          >
            {records.map(({ id, kind, name, date }) => (
              <ChoiceField
                key={id}
                type="checkbox"
                value={id}
                defaultChecked={tickedIds.includes(id)}
                label={name}
                hint={t("recordHint", {
                  kind: tKinds(kind),
                  date: format.dateTime(new Date(date), { dateStyle: "medium", timeZone: "UTC" }),
                })}
                {...form.register("recordIds")}
              />
            ))}
          </FieldGroup>
        ) : (
          <>
            <h2 className="text-sm font-medium">{t("records")}</h2>
            <p className="text-sm">{t("noRecords")}</p>
          </>
        )}
        {unconfirmedCount > 0 && <p className="text-sm">{t("unconfirmed", { count: unconfirmedCount })}</p>}
        {records.length > 0 && <p className="text-sm">{t("link", { days: REFERRAL_LINK_DAYS })}</p>}
      </div>

      <div className="border-t border-border pt-6">
        <Button ref={sendButton} type="submit">
          {t("send")}
        </Button>
      </div>

      <AlertDialog open={toConfirm !== null} onOpenChange={(isOpen) => !isOpen && setToConfirm(null)}>
        <AlertDialogContent
          title={t("confirm.title", { clinic: toConfirm?.clinic.name ?? "" })}
          body={t("confirm.body", { records: toConfirm?.records.length ?? 0 })}
          cancelLabel={t("confirm.cancel")}
          confirm={<Button onClick={send}>{t("send")}</Button>}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            sendButton.current?.focus();
          }}
        />
      </AlertDialog>
    </form>
  );
}
