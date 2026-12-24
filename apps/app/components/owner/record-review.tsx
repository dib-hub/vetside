"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/shared/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/shared/native-select";
import { addRecordItem, confirmRecordItems, discardRecordItems, finishRecord } from "@/lib/actions/owner";
import { LOW_CONFIDENCE } from "@repo/core/owner/logic";
import { itemSchema } from "@repo/core/owner/schemas";
import { RECORD_ITEM_KINDS } from "@repo/core";
import type { ReviewEntry } from "@/lib/owner/queries";
import type { RecordFile, RecordItem } from "@/lib/owner/types";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Banner } from "@/components/shared/banner";
import { CheckRow } from "@/components/shared/check-row";
import { aria, Field } from "@/components/shared/field";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { Day } from "@/components/shared/time";
import { Status } from "@/components/shared/status";
import { textLink } from "@/components/shared/text-link";
import { useRun } from "@/components/shared/use-run";

type ItemValues = z.input<typeof itemSchema>;

export function RecordQueue({ petId, queue }: { petId: string; queue: ReviewEntry[] }) {
  const router = useRouter();
  const reading = queue.some((q) => q.record.status === "processing");
  // shortcut: asks again every 2 seconds, switch to Supabase Realtime once supabase/ exists
  useEffect(() => {
    if (!reading) return;
    const timer = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(timer);
  }, [reading, router]);

  // Only the first file to check gets the filled button, so it is clear where to start.
  const first = queue.find((q) => q.record.status === "review")?.record.id;
  return queue.map(({ record, items }) => (
    <Panel key={record.id} className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="min-w-0 truncate font-medium">{record.file_name}</h3>
        <Status value={record.status} />
      </div>
      {record.status === "review" && <Review record={record} items={items} first={record.id === first} />}
      {record.status === "failed" && <Failed petId={petId} record={record} />}
    </Panel>
  ));
}

function Review({ record, items, first }: { record: RecordFile; items: RecordItem[]; first: boolean }) {
  const t = useTranslations("owner.records");
  const { run, pending, error } = useRun();
  const [picked, setPicked] = useState<string[]>([]);
  const [edits, setEdits] = useState<Record<string, ItemValues>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const ids = items.map((i) => i.id);
  const chosen = picked.filter((id) => ids.includes(id));
  const kinds = RECORD_ITEM_KINDS.filter((k) => items.some((i) => (edits[i.id]?.kind ?? i.kind) === k));

  return (
    <>
      <p className="text-muted-foreground">{t("review_intro")}</p>
      {kinds.map((kind) => (
        <div key={kind} className="grid gap-2">
          <h4 className="font-display text-lg">{t(`group_${kind}`)}</h4>
          <ul className="divide-y border-y">
            {items.filter((i) => (edits[i.id]?.kind ?? i.kind) === kind).map((item) => {
              const edit = edits[item.id];
              const data = edit ?? item.data;
              const unsure = !edit && item.confidence !== null && item.confidence < LOW_CONFIDENCE;
              return (
                <li key={item.id} className={cn("grid gap-3 py-3", unsure && "-mx-4 bg-warning px-4")}>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <CheckRow
                        checked={chosen.includes(item.id)}
                        onChange={(e) => setPicked(e.target.checked ? [...chosen, item.id] : chosen.filter((id) => id !== item.id))}
                        className="items-center gap-2 font-medium"
                      >
                        {data.name}
                      </CheckRow>
                      <div className="pl-8">
                        <p className="text-sm tabular-nums">
                          <Day date={edit?.date ?? item.date} />
                          {[data.dose, data.frequency, [data.value, data.unit].filter(Boolean).join(" ")].filter(Boolean).map((x) => ` · ${x}`)}
                        </p>
                        {item.source_quote && (
                          <p className="mt-1 text-sm text-muted-foreground">
                            <a href={`${record.url}#page=${item.source_page ?? 1}`} target="_blank" rel="noreferrer" className={textLink}>{t("page", { page: item.source_page ?? 1 })}</a> <q>{item.source_quote}</q>
                          </p>
                        )}
                        {unsure && <p className="mt-1 text-sm font-medium text-warning-foreground">{t("unsure")}</p>}
                      </div>
                    </div>
                    {editing !== item.id && (
                      <Button variant="ghost" onClick={() => setEditing(item.id)}>{t("edit")}<span className="sr-only"> {data.name}</span></Button>
                    )}
                  </div>
                  {editing === item.id && (
                    <ItemForm
                      idPrefix={item.id}
                      initial={edit ?? { ...item.data, kind: item.kind, date: item.date }}
                      submitLabel={t("keep_edit")}
                      pending={false}
                      onSubmit={(v) => { setEdits({ ...edits, [item.id]: v }); setEditing(null); }}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <ActionError error={error} />
      <div className="flex flex-wrap gap-2">
        <Button variant={first ? "default" : "outline"} disabled={pending || editing !== null} onClick={() => run(() => confirmRecordItems(record.id, chosen.length ? chosen : ids, edits), () => setPicked([]), t("confirmed"))}>
          {pending ? t("saving") : chosen.length ? t("confirm_selected", { count: chosen.length }) : t("confirm_all")}
        </Button>
        <ConfirmButton
          label={chosen.length ? t("discard_selected", { count: chosen.length }) : t("discard_all")}
          title={t("discard_title")}
          body={t("discard_body")}
          confirm={t("discard")}
          action={() => discardRecordItems(record.id, chosen.length ? chosen : ids)}
          onDone={() => setPicked([])}
        />
      </div>
    </>
  );
}

function Failed({ petId, record }: { petId: string; record: RecordFile }) {
  const t = useTranslations("owner.records");
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(0);
  const { run, pending, error } = useRun();
  return (
    <>
      <Banner tone="danger">{t("failed")}</Banner>
      {open ? (
        <>
          {/* A new key empties the form, so a card with four vaccines can be typed in one after another. */}
          <ItemForm key={saved} idPrefix={record.id} submitLabel={t("save_item")} pending={pending} onSubmit={(v) => run(() => addRecordItem(petId, record.id, v), () => setSaved(saved + 1))} />
          <p role="status" className="text-sm text-muted-foreground">{saved > 0 && t("items_saved", { count: saved })}</p>
          <Button variant="outline" disabled={pending} onClick={() => run(() => finishRecord(record.id))} className="justify-self-start">{t("done_with_file")}</Button>
        </>
      ) : (
        <Button variant="outline" onClick={() => setOpen(true)} className="justify-self-start">{t("enter_manually")}</Button>
      )}
      <ActionError error={error} />
    </>
  );
}

function ItemForm({ idPrefix, initial, submitLabel, pending, onSubmit }: { idPrefix: string; initial?: Partial<ItemValues>; submitLabel: string; pending: boolean; onSubmit: (values: ItemValues) => void }) {
  const t = useTranslations("owner.records");
  const pets = useTranslations("owner.pets");
  const { register, control, handleSubmit, formState: { errors } } = useForm<ItemValues>({
    resolver: zodResolver(itemSchema, undefined, { raw: true }),
    defaultValues: { kind: "vaccine", name: "", date: "", value: "", unit: "", dose: "", frequency: "", ...initial },
  });
  const isWeight = useWatch({ control, name: "kind" }) === "weight";
  const field = (name: keyof ItemValues) => ({ ...aria(`${idPrefix}-${name}`, errors[name]), ...register(name) });
  // The button that opened this form is gone by now, so the keyboard moves into it.
  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-2 gap-4 rounded-lg border bg-background p-4">
      <Field id={`${idPrefix}-kind`} label={t("kind")} error={errors.kind?.message} className="max-sm:col-span-2">
        <NativeSelect autoFocus {...field("kind")}>{RECORD_ITEM_KINDS.map((k) => <option key={k} value={k}>{t(`kind_${k}`)}</option>)}</NativeSelect>
      </Field>
      <Field id={`${idPrefix}-date`} label={t("date")} error={errors.date?.message} className="max-sm:col-span-2"><Input type="date" {...field("date")} /></Field>
      <Field id={`${idPrefix}-name`} label={t("name")} error={errors.name?.message} className="col-span-2"><Input {...field("name")} /></Field>
      <Field id={`${idPrefix}-dose`} label={t("dose")} error={errors.dose?.message}><Input {...field("dose")} /></Field>
      <Field id={`${idPrefix}-frequency`} label={t("frequency")} error={errors.frequency?.message}><Input {...field("frequency")} /></Field>
      <Field id={`${idPrefix}-value`} label={t("value")} error={errors.value?.message}><Input {...field("value")} /></Field>
      <Field id={`${idPrefix}-unit`} label={t("unit")} error={errors.unit?.message}>
        {isWeight ? <NativeSelect {...field("unit")}><option value="">{t("choose")}</option><option value="kg">{pets("kg")}</option><option value="lb">{pets("lb")}</option></NativeSelect> : <Input {...field("unit")} />}
      </Field>
      <Button type="submit" variant="outline" disabled={pending} className="col-span-2">{pending ? t("saving") : submitLabel}</Button>
    </form>
  );
}
