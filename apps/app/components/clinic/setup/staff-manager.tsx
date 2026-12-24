"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { SelectField, TextField } from "@/components/shared/form-fields";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { ROLES } from "@/lib/auth/roles";
import type { StaffMember } from "@/lib/clinic/data";
import { staffInviteSchema } from "@/lib/clinic/setup-schemas";
import { ReadOnlyNote, useReadOnly } from "../read-only";
import { FinishStep } from "./finish-step";
import { LicenseBadge } from "./license-badge";
import { LicensesField, NEW_LICENSE } from "./licenses-field";
import { useOnboarding } from "./onboarding-context";
import { useFields } from "./setup-form";

type Invited = Pick<StaffMember, "fullName" | "email" | "role" | "licenses" | "twoStepSetUp">;

const NEW_INVITE: z.input<typeof staffInviteSchema> = { email: "", role: "vet", licenses: [] };

export function StaffManager({ staff, today }: { staff: StaffMember[]; today: string }) {
  const t = useTranslations();
  const onboarding = useOnboarding();
  const isReadOnly = useReadOnly();
  // shortcut: new invites live in this tab only, send them with the invite action when the backend exists.
  const [invited, setInvited] = useState<Invited[]>([]);
  const lastInvited = invited.at(-1);

  const form = useForm({ resolver: zodResolver(staffInviteSchema), defaultValues: NEW_INVITE });
  const field = useFields(form);
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "licenses", keyName: "key" });
  const role = useWatch({ control: form.control, name: "role" });

  const invite = form.handleSubmit(({ email, role, licenses }) => {
    if ([...staff, ...invited].some((member) => member.email === email)) {
      form.setError("email", { message: "emailTaken" }, { shouldFocus: true });
      return;
    }
    setInvited((previous) => [...previous, { fullName: email, email, role, licenses, twoStepSetUp: false }]);
    form.reset(NEW_INVITE);
  });

  return (
    <div className="flex flex-col gap-12">
      <section aria-labelledby="staff-title" className="flex flex-col gap-3">
        <h2 id="staff-title" className="font-display text-xl">
          {t("setup.staff.list")}
        </h2>
        <ul className="divide-y divide-border border-y border-border">
          {[...staff, ...invited].map((member) => (
            <li key={member.email} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
              <div className="min-w-0">
                {/* A new invite has no profile yet, and in onboarding a profile would take you out of the setup. */}
                {onboarding || !("id" in member) ? (
                  <p className="font-medium wrap-break-word">{member.fullName}</p>
                ) : (
                  <Link
                    href={`/clinic/settings/staff/${member.id}`}
                    className="-mx-2 inline-flex min-h-11 items-center rounded-sm px-2 font-medium text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
                  >
                    {member.fullName}
                  </Link>
                )}
                <p className="text-sm text-muted-foreground">{t(`roles.${member.role}`)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!member.twoStepSetUp && <StatusBadge tone="neutral">{t("setup.staff.invited")}</StatusBadge>}
                {member.licenses.map((license) => (
                  <LicenseBadge key={license.region} license={license} today={today} />
                ))}
                {member.role === "vet" && member.licenses.length === 0 && (
                  <StatusBadge tone="attention">{t("setup.staff.noLicense")}</StatusBadge>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {isReadOnly ? (
        <ReadOnlyNote />
      ) : (
        <section aria-labelledby="invite-title" className="flex flex-col gap-6">
          <div>
            <h2 id="invite-title" className="font-display text-xl">
              {t("setup.staff.invite")}
            </h2>
            <p className="text-muted-foreground">{t("setup.staff.inviteAbout")}</p>
          </div>
          <form noValidate method="post" onSubmit={invite} className="flex flex-col gap-6">
            <div className="grid items-start gap-6 md:grid-cols-2">
              <TextField label={t("setup.staff.email")} type="email" autoComplete="off" {...field("email")} />
              <SelectField label={t("setup.staff.role")} {...field("role", { onChange: ({ target }) => target.value !== "vet" && remove() })}>
                {ROLES.map((option) => (
                  <option key={option} value={option}>
                    {t(`roles.${option}`)}
                  </option>
                ))}
              </SelectField>
            </div>
            {role === "vet" && (
              <LicensesField items={fields} field={field} onAdd={() => append(NEW_LICENSE)} onRemove={remove} />
            )}
            <div className="flex flex-wrap items-center gap-4">
              <Button type="submit" variant={onboarding ? "outline" : "default"}>
                {t("setup.staff.sendInvite")}
              </Button>
              <p role="status" className="text-sm wrap-break-word">
                {lastInvited && t("setup.staff.inviteSent", { email: lastInvited.email })}
              </p>
            </div>
          </form>
        </section>
      )}

      <FinishStep step="staff">{t("setup.continue")}</FinishStep>
    </div>
  );
}
