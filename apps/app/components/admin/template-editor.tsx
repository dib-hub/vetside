"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Column, Columns } from "@/components/shared/columns";
import { Banner } from "@/components/shared/banner";
import { aria, Field } from "@/components/shared/field";
import { ActionError, Problem } from "@/components/shared/problem";
import { When } from "@/components/shared/time";
import { focusFirstProblem, useRun } from "@/components/shared/use-run";
import { useUnsavedWarning } from "@/components/shared/use-unsaved-warning";
import { Button } from "@/components/shared/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveTemplate } from "@/lib/actions/admin";
import { blanksFor, templateProblems } from "@/lib/admin/logic";
import { templateSchema } from "@/lib/admin/schemas";
import type { Template, TemplateKind } from "@/lib/admin/types";
import type { Locale } from "@repo/core";
import type messages from "@/messages/en-US.json";

type Blank = keyof (typeof messages)["admin"]["templates"]["blanks"];

export function TemplateEditor({ kind, locale, saved, tz }: { kind: TemplateKind; locale: Locale; saved: Template | null; tz: string }) {
  const t = useTranslations("admin.templates");
  const body = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState({ subject: saved?.subject ?? "", body: saved?.body ?? "" });
  // What this editor started from. Kept from the first render, so someone else's newer save is noticed.
  const [base, setBase] = useState({ text, saved_at: saved?.updated_at ?? null });
  const [tried, setTried] = useState(false);
  const { run, pending, error } = useRun();
  const parsed = templateSchema.safeParse(text);
  const empty = (field: "subject" | "body") => (tried && !parsed.success ? parsed.error.issues.find((i) => i.path[0] === field)?.message : undefined);
  const { unknown, missing, broken } = templateProblems(kind, text.subject, text.body);
  const problems = [...unknown.map((b) => t("unknown", { blank: `{{${b}}}` })), ...missing.map((b) => t("must_have", { blank: `{{${b}}}` })), ...(broken ? [t("broken")] : [])];
  const blanks = blanksFor(kind) as Blank[];
  const unsaved = text.subject !== base.text.subject || text.body !== base.text.body;
  useUnsavedWarning(unsaved, t("leave_unsaved"));

  function insert(blank: string) {
    const box = body.current;
    if (!box) return;
    const { selectionStart: from, selectionEnd: to } = box;
    const added = `{{${blank}}}`;
    setText({ ...text, body: text.body.slice(0, from) + added + text.body.slice(to) });
    requestAnimationFrame(() => {
      box.focus();
      box.setSelectionRange(from + added.length, from + added.length);
    });
  }

  return (
    <form noValidate onSubmit={(e) => {
      e.preventDefault();
      setTried(true);
      focusFirstProblem(e.currentTarget);
      if (parsed.success && !problems.length) run(() => saveTemplate(kind, locale, text, base.saved_at), ({ saved_at }) => setBase({ text, saved_at }), t("saved"));
    }}>
      <fieldset disabled={pending} className="grid min-w-0 content-start gap-4">
        <legend className="sr-only">{t(`kind_${kind}`)}</legend>
        {!base.saved_at && <Banner tone="warning">{t("not_translated")}</Banner>}
        <Columns lead className="gap-4">
          <Column className="gap-4">
            <Field id="subject" label={t("subject")} error={empty("subject")}><Input {...aria("subject", empty("subject"))} value={text.subject} maxLength={150} onChange={(e) => setText({ ...text, subject: e.target.value })} /></Field>
            <Field id="body" label={t("body")} error={empty("body")}><Textarea ref={body} {...aria("body", empty("body"))} rows={12} value={text.body} maxLength={5000} onChange={(e) => setText({ ...text, body: e.target.value })} /></Field>
          </Column>
          <div className="grid gap-2">
            <p id="blanks" className="text-sm font-medium">{t("blanks_title")}</p>
            <div role="group" aria-labelledby="blanks" className="flex flex-wrap gap-2">{blanks.map((b) => <Button key={b} variant="outline" onClick={() => insert(b)}>{t(`blanks.${b}`)}</Button>)}</div>
          </div>
        </Columns>
        <ul role="alert" className="grid gap-1">{(unsaved || tried) && problems.map((p) => <li key={p}><Problem>{p}</Problem></li>)}</ul>
        <ActionError error={error} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!unsaved}>{pending ? t("saving") : t("save")}</Button>
          <p role="status" className="text-sm text-muted-foreground">{unsaved ? t("unsaved") : base.saved_at && t.rich("last_saved", { date: () => <When key="d" at={base.saved_at ?? ""} tz={tz} as="stamp" /> })}</p>
        </div>
      </fieldset>
    </form>
  );
}
