"use client";

import { useRef, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { aria, Field } from "@/components/shared/field";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { focusFirstProblem, useRun } from "@/components/shared/use-run";
import { useUnsavedWarning } from "@/components/shared/use-unsaved-warning";
import { Button } from "@/components/shared/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { discardRedFlagDraft, publishRedFlags, saveRedFlagDraft } from "@/lib/actions/admin";
import { changes, cleanItems } from "@/lib/admin/logic";
import { reviewer as reviewerSchema } from "@/lib/admin/schemas";
import type { RedFlagList } from "@/lib/admin/types";

const toRows = (items: string[]) => items.map((text, id) => ({ id, text }));
const same = (a: string[], b: string[]) => a.join("\n") === b.join("\n");

/** Edits stay a draft until a vet has read the list and an admin publishes it with the vet's name. */
export function RedFlagEditor({ list, name }: { list: RedFlagList; name: string }) {
  const t = useTranslations("admin.flags");
  const live = list.versions[0]?.items ?? [];
  const nextId = useRef(1000);
  const [rows, setRows] = useState(() => toRows(list.draft ?? live));
  // What this editor started from. Kept from the first render, so a newer draft by someone else is noticed.
  const [base, setBase] = useState({ items: list.draft ?? live, saved_at: list.draft_saved_at });
  const { run, pending, error } = useRun();
  const items = cleanItems(rows.map((r) => r.text));
  const unsaved = !same(items, base.items);
  const { added, removed } = changes(live, items);
  const differs = added.length + removed.length > 0;
  const needsOne = list.species === "all" && !items.length;
  useUnsavedWarning(unsaved, t("leave_unsaved"));

  return (
    <Panel>
      <fieldset disabled={pending} className="grid min-w-0 gap-4">
        <legend className="sr-only">{name}</legend>
        <ol className="grid gap-3">
          {rows.map((r, i) => (
            <li key={r.id} className="grid gap-1">
              <Label htmlFor={`sign-${r.id}`}>{t("sign_number", { number: i + 1 })}</Label>
              <div className="flex items-start gap-1">
                {/* Grows with the text, so the whole sign can always be read. */}
                <Textarea id={`sign-${r.id}`} rows={1} className="min-w-0 flex-1 resize-none" value={r.text} maxLength={200} onChange={(e) => setRows(rows.map((x) => (x.id === r.id ? { ...x, text: e.target.value.replace(/\n/g, " ") } : x)))} />
                <Button variant="ghost" size="icon" aria-label={t("remove", { number: i + 1 })} onClick={() => setRows(rows.filter((x) => x.id !== r.id))}><X aria-hidden strokeWidth={1.5} /></Button>
              </div>
            </li>
          ))}
        </ol>
        {!rows.length && <p className="text-muted-foreground">{t("no_signs")}</p>}
        <Button variant="outline" className="justify-self-start" onClick={() => setRows([...rows, { id: nextId.current++, text: "" }])}><Plus aria-hidden strokeWidth={1.5} />{t("add")}</Button>
        <ActionError error={error} />
        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          {/* A new key for every change, so a vet's name can never carry over to a different list. */}
          <Publish key={items.join("\n")} list={list} name={name} items={items} live={live} base={base.saved_at} disabled={!differs || needsOne} />
          <Button variant="outline" disabled={!unsaved} onClick={() => run(() => saveRedFlagDraft(list.species, items, base.saved_at), ({ saved_at }) => setBase({ items, saved_at }), t("draft_saved"))}>{pending ? t("saving") : t("save_draft")}</Button>
          {base.saved_at && (
            <ConfirmButton
              variant="ghost"
              label={t("discard")}
              title={t("discard_title")}
              body={t(list.versions.length ? "discard_body" : "discard_body_empty")}
              confirm={t("discard")}
              action={() => discardRedFlagDraft(list.species, base.saved_at)}
              onDone={() => { setRows(toRows(live)); setBase({ items: live, saved_at: null }); }}
            />
          )}
        </div>
        <p role="status" className="text-sm text-muted-foreground">{needsOne && `${t("needs_one")} `}{unsaved ? t("unsaved") : !differs ? t("no_changes") : t("draft_saved")}</p>
      </fieldset>
    </Panel>
  );
}

function Publish({ list, name, items, live, base, disabled }: { list: RedFlagList; name: string; items: string[]; live: string[]; base: string | null; disabled: boolean }) {
  const t = useTranslations("admin.flags");
  const [open, setOpen] = useState(false);
  const [vet, setVet] = useState("");
  const [tried, setTried] = useState(false);
  const { run, pending, error } = useRun();
  const { added, removed } = changes(live, items);
  const parsed = reviewerSchema.safeParse(vet);
  const problem = tried && !parsed.success ? "required" : undefined;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button disabled={disabled}>{t("publish")}</Button></DialogTrigger>
      <DialogContent title={t("publish_title", { name })} description={t("publish_body")}>
        {removed.length > 0 && (
          <div className="grid gap-1 rounded-lg border border-destructive px-4 py-3 text-destructive">
            <p className="flex items-center gap-2 font-medium"><Minus aria-hidden className="size-5" strokeWidth={1.5} />{t("removed", { count: removed.length })}</p>
            <ul className="list-disc pl-6">{removed.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
        )}
        {added.length > 0 && (
          <div className="grid gap-1 rounded-lg bg-secondary px-4 py-3 text-secondary-foreground">
            <p className="flex items-center gap-2 font-medium"><Plus aria-hidden className="size-5" strokeWidth={1.5} />{t("added", { count: added.length })}</p>
            <ul className="list-disc pl-6">{added.map((i) => <li key={i}>{i}</li>)}</ul>
          </div>
        )}
        <form noValidate className="grid gap-4" onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          focusFirstProblem(e.currentTarget);
          if (parsed.success) run(() => publishRedFlags(list.species, items, vet, list.versions[0]?.version ?? 0, base), () => setOpen(false), t("published"));
        }}>
          <Field id="reviewer" label={t("reviewer")} hint={t("reviewer_hint")} error={problem}><Input {...aria("reviewer", problem)} value={vet} onChange={(e) => setVet(e.target.value)} autoComplete="off" /></Field>
          <ActionError error={error} />
          <Button type="submit" disabled={pending}>{pending ? t("publishing") : t("publish_now")}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
