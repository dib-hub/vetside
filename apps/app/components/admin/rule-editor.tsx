"use client";

import { useState, type ComponentProps } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { DRUG_CLASSES, RULE_TYPES, type Region, type Rule, type RuleKey } from "@repo/core/rules/keys";
import { useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";
import { CheckRow } from "@/components/shared/check-row";
import { Choices } from "@/components/shared/choices";
import { aria, Field } from "@/components/shared/field";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";
import { Button } from "@/components/shared/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { saveRule } from "@/lib/actions/admin";
import { ruleSchema, type ruleForm } from "@/lib/admin/schemas";

type Form = z.input<typeof ruleForm>;

/** `base` fills in the form. Saving adds a new version and never changes an old one. */
export function RuleEditor({ region, ruleKey, base, newest, current, today, place, label }: { region: Region; ruleKey: RuleKey; base: Rule | null; newest: number; current: string | null; today: string; place: string; label: "set" | "edit" | "edit_next" }) {
  const t = useTranslations("admin.rules");
  const [open, setOpen] = useState(false);
  const { run, pending, error } = useRun();
  const type = RULE_TYPES[ruleKey];
  const value = base?.value;
  const months = typeof value === "object" && !Array.isArray(value) ? value : null;
  const waiting = base && base.effective_from > today;
  const { register, control, handleSubmit, reset, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(ruleSchema(ruleKey, { today, current }), undefined, { raw: true }),
    defaultValues: {
      yes: typeof value === "boolean" ? (value ? "yes" : "no") : "",
      number: typeof value === "number" ? String(value) : "",
      in_person_months: months ? String(months.in_person_months) : "",
      video_months: months ? String(months.video_months) : "",
      classes: Array.isArray(value) ? value : [],
      effective_from: waiting ? base.effective_from : today,
      effective_to: base?.effective_to && base.effective_to > today ? base.effective_to : "",
      source_url: base?.source_url ?? "",
      checked_on: today,
    },
  });
  const id = (name: string) => `${label}-${ruleKey}-${name}`;
  const field = (name: "number" | "in_person_months" | "video_months" | "effective_from" | "effective_to" | "source_url" | "checked_on", text: string, props: ComponentProps<"input"> = {}, hint?: string) => (
    <Field id={id(name)} label={text} hint={hint} error={errors[name]?.message}><Input {...props} {...aria(id(name), errors[name])} {...register(name)} /></Field>
  );
  // Closing without saving forgets what was typed.
  const change = (next: boolean) => {
    setOpen(next);
    if (!next) reset();
  };
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild><Button variant="outline">{t(label)}<span className="sr-only"> {t(`key_${ruleKey}`)}</span></Button></DialogTrigger>
      <DialogContent title={t(`key_${ruleKey}`)} description={t("edit_note", { place, version: newest + 1 })} className="max-w-lg">
        <form noValidate className="grid gap-4" onSubmit={handleSubmit((form) => run(() => saveRule(region, ruleKey, form, newest, waiting ? base.id : null), () => change(false), t("rule_saved")))}>
          {type === "boolean" && (
            <Controller control={control} name="yes" render={({ field: f, fieldState }) => (
              <Choices legend={t("answer")} error={fieldState.error && t("choose_answer")} name={id("yes")} value={f.value === "yes" || f.value === "no" ? f.value : null} onChange={f.onChange} options={[{ value: "yes", label: t("yes") }, { value: "no", label: t("no") }]} />
            )} />
          )}
          {type === "integer" && field("number", t("answer"), { inputMode: "numeric", className: "max-w-32" }, t(ruleKey === "rx_max_refills" ? "refills_hint" : "days_hint"))}
          {type === "list" && (
            <fieldset className="grid gap-1">
              <legend className="mb-1 text-sm font-medium">{t("answer")}</legend>
              {DRUG_CLASSES.map((c) => <CheckRow key={c} value={c} {...register("classes")} className="items-center">{t(`class_${c}`)}</CheckRow>)}
              <p className="text-sm text-muted-foreground">{t("list_hint")}</p>
            </fieldset>
          )}
          {type === "validity" && <div className="grid gap-4 sm:grid-cols-2">{field("in_person_months", t("after_clinic"), { inputMode: "numeric" })}{field("video_months", t("after_video"), { inputMode: "numeric" })}</div>}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("effective_from", t("from"), { type: "date" })}
            {field("effective_to", t("to"), { type: "date" }, t("to_hint"))}
          </div>
          {field("source_url", t("source_link"), { type: "url" }, t("source_hint"))}
          {field("checked_on", t("checked_by_you"), { type: "date", max: today })}
          <ActionError error={error} />
          <Button type="submit" disabled={pending}>{pending ? t("saving") : t("save_version")}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
