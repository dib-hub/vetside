"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { type FieldValues, useForm, useWatch } from "react-hook-form";
import { ChoiceField, SelectField, TextareaField, TextField } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import { SheetClose } from "@/components/ui/sheet";
import type { Clinic, FollowUp, Template, Visit } from "@/lib/clinic/data";
import { addDays, dateInZone } from "@/lib/clinic/dates";
import { takesTime } from "@/lib/clinic/schedule";
import {
  followUpCallSchema,
  followUpChangeSchema,
  followUpCloseSchema,
  followUpLinkSchema,
  followUpMessageSchema,
} from "@/lib/clinic/setup-schemas";
import { fillTemplate } from "@/lib/clinic/template";
import type { Option } from "../filter";
import { type Form, useFields } from "../setup/setup-form";
import { useStartTime } from "../visit-time";
import type { FollowUpItem } from "./follow-up-card";

const DAYS_TO_WAIT = 3;

type FormProps = {
  item: FollowUpItem;
  viewerId: string;
  clinic: Pick<Clinic, "name" | "now" | "timezone" | "settings">;
  onSave: (change: Partial<FollowUp>) => void;
  onBack: () => void;
};

/** With a visit that will take place, the visit is the next step. Without one there is a day to get in touch again. */
function planOf({ followUp, visit }: FollowUpItem, { now, timezone }: Pick<Clinic, "now" | "timezone">) {
  const today = dateInZone(now, timezone);
  const hasVisit = followUp.stage === "booked" && visit !== null && takesTime(visit);
  const nextActionOn = hasVisit ? "" : addDays(today, DAYS_TO_WAIT);
  const change = hasVisit ? {} : { visitId: null };
  return { today, hasVisit, nextActionOn, change };
}

function ActionForm<Input extends FieldValues, Output>({
  form,
  saveLabel,
  isDestructive = false,
  onSave,
  onBack,
  children,
}: {
  form: Form<Input, Output>;
  saveLabel: string;
  isDestructive?: boolean;
  onSave: (values: Output) => void;
  onBack: () => void;
  children: React.ReactNode;
}) {
  const t = useTranslations("followUps.panel");
  return (
    <form noValidate method="post" onSubmit={form.handleSubmit(onSave)} className="flex flex-col gap-6">
      {children}
      <div className="flex flex-wrap gap-3 border-t border-border pt-6">
        <Button type="submit" variant={isDestructive ? "destructive" : "default"}>
          {saveLabel}
        </Button>
        <Button type="button" variant="outline" onClick={onBack}>
          {t("back")}
        </Button>
      </div>
    </form>
  );
}

export function CallForm({ item, viewerId, clinic, onSave, onBack }: FormProps) {
  const t = useTranslations("followUps.forms");
  const { today, hasVisit, nextActionOn, change } = planOf(item, clinic);
  const form = useForm({ resolver: zodResolver(followUpCallSchema(today, hasVisit)), defaultValues: { note: "", nextActionOn } });
  const field = useFields(form);
  return (
    <ActionForm
      form={form}
      saveLabel={t("saveCall")}
      onBack={onBack}
      onSave={({ note, nextActionOn }) =>
        onSave({
          ...change,
          stage: hasVisit ? "booked" : "contacted",
          nextActionOn,
          log: [...item.followUp.log, { id: crypto.randomUUID(), at: clinic.now, byId: viewerId, kind: "call", note }],
        })
      }
    >
      <TextareaField label={t("note")} rows={4} maxLength={500} {...field("note")} />
      {!hasVisit && <TextField label={t("nextActionOn")} type="date" min={today} {...field("nextActionOn")} />}
    </ActionForm>
  );
}

export function MessageForm({ item, viewerId, templates, clinic, onSave, onBack }: FormProps & { templates: Template[] }) {
  const t = useTranslations("followUps.forms");
  const startTime = useStartTime();
  const { today, hasVisit, nextActionOn, change } = planOf(item, clinic);
  const { estimate, visit } = item;
  const { paymentPlanLinks } = clinic.settings;
  // Without a visit there is no time to fill in.
  const usable = templates.filter(({ subject, body }) => hasVisit || !`${subject}${body}`.includes("{{visit_time}}"));
  const form = useForm({
    resolver: zodResolver(followUpMessageSchema(today, hasVisit)),
    defaultValues: { templateId: usable[0]?.id ?? "", hasPlanLinks: false, nextActionOn },
  });
  const field = useFields(form);
  const [templateId, hasPlanLinks] = useWatch({ control: form.control, name: ["templateId", "hasPlanLinks"] });
  const template = usable.find(({ id }) => id === templateId);

  if (!template) {
    return (
      <>
        <p>{t("noTemplates")}</p>
        <BackButton onBack={onBack} />
      </>
    );
  }

  const values = {
    owner_name: estimate.ownerName,
    pet_name: estimate.petName,
    clinic_name: clinic.name,
    visit_time: visit ? startTime(visit, clinic.timezone, true) : "",
    link: `${window.location.origin}/app/estimates/${estimate.id}`,
  };
  return (
    <ActionForm
      form={form}
      saveLabel={t("send")}
      onBack={onBack}
      onSave={({ nextActionOn }) =>
        onSave({
          ...change,
          stage: hasVisit ? "booked" : "contacted",
          nextActionOn,
          log: [
            ...item.followUp.log,
            { id: crypto.randomUUID(), at: clinic.now, byId: viewerId, kind: "message", note: template.name },
          ],
        })
      }
    >
      <SelectField label={t("template")} {...field("templateId")}>
        {usable.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
      {paymentPlanLinks.length > 0 && (
        <ChoiceField type="checkbox" label={t("planLink")} {...form.register("hasPlanLinks")} />
      )}
      <section aria-labelledby="follow-up-preview-title" className="flex flex-col gap-2 text-sm">
        <h3 id="follow-up-preview-title" className="font-medium">
          {t("preview", { owner: estimate.ownerName })}
        </h3>
        <div className="flex flex-col gap-3 rounded-md border border-border bg-card p-4 text-card-foreground">
          <p className="border-b border-border pb-3 font-medium wrap-break-word">{fillTemplate(template.subject, values)}</p>
          <p className="wrap-anywhere whitespace-pre-line">{fillTemplate(template.body, values)}</p>
          {hasPlanLinks &&
            paymentPlanLinks.map((plan) => (
              <p key={plan.url} className="wrap-anywhere">
                {t("planLine", plan)}
              </p>
            ))}
        </div>
      </section>
      {!hasVisit && <TextField label={t("nextActionOn")} type="date" min={today} {...field("nextActionOn")} />}
      <p className="text-sm text-muted-foreground">{t("sendNote")}</p>
    </ActionForm>
  );
}

export function LinkForm({
  item,
  visits,
  clinic,
  canBook,
  onSave,
  onBack,
}: FormProps & { visits: Visit[]; canBook: boolean }) {
  const t = useTranslations("followUps.forms");
  const tCommon = useTranslations("common");
  const startTime = useStartTime();
  const { followUp, estimate } = item;
  const usable = visits.filter(
    ({ id, patientId, status }) =>
      patientId === followUp.patientId && id !== followUp.visitId && (status === "booked" || status === "checked_in"),
  );
  const form = useForm({
    resolver: zodResolver(followUpLinkSchema),
    defaultValues: { visitId: usable.length === 1 ? usable[0].id : "" },
  });
  const field = useFields(form);

  if (usable.length === 0) {
    return (
      <>
        <p>
          {t(planOf(item, clinic).hasVisit ? "noOtherVisits" : "noVisits", { pet: estimate.petName })}{" "}
          {t(canBook ? "bookOne" : "askToBook")}
        </p>
        <div className="flex flex-wrap gap-3 border-t border-border pt-6">
          {canBook && (
            <Button asChild>
              <SheetClose asChild>
                <Link href="/clinic/calendar">{t("openCalendar")}</Link>
              </SheetClose>
            </Button>
          )}
          <BackButton onBack={onBack} />
        </div>
      </>
    );
  }
  return (
    <ActionForm
      form={form}
      saveLabel={t("saveLink")}
      onBack={onBack}
      onSave={({ visitId }) => onSave({ visitId, stage: "booked", nextActionOn: null })}
    >
      <SelectField label={t("visit", { pet: estimate.petName })} hint={t("linkNote")} {...field("visitId")}>
        <option value="">{tCommon("choose")}</option>
        {usable.map((visit) => (
          <option key={visit.id} value={visit.id}>
            {t("visitOption", { time: startTime(visit, clinic.timezone, true), reason: visit.reason })}
          </option>
        ))}
      </SelectField>
    </ActionForm>
  );
}

export function ChangeForm({ item, staff, clinic, onSave, onBack }: FormProps & { staff: Option[] }) {
  const t = useTranslations("followUps.forms");
  const { followUp } = item;
  const { today, hasVisit, nextActionOn, change } = planOf(item, clinic);
  const form = useForm({
    resolver: zodResolver(followUpChangeSchema(today, hasVisit, followUp.nextActionOn)),
    defaultValues: { assigneeId: followUp.assigneeId ?? "", nextActionOn: followUp.nextActionOn ?? nextActionOn },
  });
  const field = useFields(form);
  return (
    <ActionForm
      form={form}
      saveLabel={t("saveChange")}
      onBack={onBack}
      onSave={(values) =>
        // Without its visit, a booked one is back to waiting for an answer.
        onSave({ ...change, ...values, stage: followUp.stage === "booked" && !hasVisit ? "contacted" : followUp.stage })
      }
    >
      <SelectField label={t("assignee")} {...field("assigneeId")}>
        <option value="">{t("noOne")}</option>
        {staff.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
      {!hasVisit && <TextField label={t("nextActionOn")} type="date" min={today} {...field("nextActionOn")} />}
    </ActionForm>
  );
}

export function CloseForm({ clinic, onSave, onBack }: FormProps) {
  const t = useTranslations("followUps.forms");
  const form = useForm({ resolver: zodResolver(followUpCloseSchema), defaultValues: { closeReason: "" } });
  const field = useFields(form);
  return (
    <ActionForm
      form={form}
      isDestructive
      saveLabel={t("saveClose")}
      onBack={onBack}
      onSave={({ closeReason }) =>
        onSave({
          stage: "closed_lost",
          closeReason,
          closedOn: dateInZone(clinic.now, clinic.timezone),
          nextActionOn: null,
        })
      }
    >
      <TextareaField label={t("closeReason")} hint={t("closeNote")} rows={4} maxLength={500} {...field("closeReason")} />
    </ActionForm>
  );
}

function BackButton({ onBack }: { onBack: () => void }) {
  const t = useTranslations("followUps.panel");
  return (
    <Button type="button" variant="outline" onClick={onBack} className="self-start">
      {t("back")}
    </Button>
  );
}
