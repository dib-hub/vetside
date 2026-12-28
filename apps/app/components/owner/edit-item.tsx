"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { RecordItemKind } from "@repo/core";
import { isOwnItem } from "@repo/core/owner/logic";
import { addRecordItem, removeRecordItem, updateRecordItem } from "@/lib/actions/owner";
import { Banner } from "@/components/shared/banner";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { ActionError } from "@/components/shared/problem";
import { bannerLink } from "@/components/shared/text-link";
import { useRun } from "@/components/shared/use-run";
import { Button } from "@/components/shared/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import type { RecordItem } from "@/lib/owner/types";
import { ItemForm } from "./record-review";

/** Correct or remove a saved item. Shows nothing for what the clinic wrote. */
export function EditItem({ item }: { item: RecordItem }) {
  const t = useTranslations("owner.records");
  const pets = useTranslations("owner.pets");
  const common = useTranslations("shared.common");
  const [open, setOpen] = useState(false);
  const { run, pending, error } = useRun();
  if (!isOwnItem(item)) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="link" size="flush" className="justify-start justify-self-start text-sm">{t("edit")}<span className="sr-only"> {item.data.name}</span></Button></DialogTrigger>
      <DialogContent title={t("edit_title")}>
        <ItemForm
          idPrefix={`edit-${item.id}`}
          initial={{ ...item.data, kind: item.kind, date: item.date }}
          submitLabel={pets("save_changes")}
          pending={pending}
          onSubmit={(v) => run(() => updateRecordItem(item.id, v), () => setOpen(false), t("confirmed"))}
          onCancel={() => setOpen(false)}
        />
        <ActionError error={error} />
        <ConfirmButton
          variant="ghost"
          className="justify-self-start"
          label={common("remove")}
          title={t("remove_title", { name: item.data.name })}
          body={t("remove_body")}
          confirm={common("remove")}
          action={() => removeRecordItem(item.id)}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Type an item in with no file behind it. */
export function AddItem({ petId, kind }: { petId: string; kind?: RecordItemKind }) {
  const t = useTranslations("owner.records");
  const [open, setOpen] = useState(Boolean(kind));
  const [saved, setSaved] = useState(0);
  const { run, pending, error } = useRun();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <SavedNote petId={petId} count={saved} />
      {open ? (
        <>
          <ItemForm key={saved} idPrefix="new-item" initial={{ kind }} submitLabel={t("save_item")} pending={pending} onSubmit={(v) => run(() => addRecordItem(petId, null, v), () => setSaved(saved + 1), t("confirmed"))} onCancel={() => setOpen(false)} />
          <ActionError error={error} />
        </>
      ) : (
        <Button variant="outline" className="sm:justify-self-start" onClick={() => setOpen(true)}>{t("by_hand")}</Button>
      )}
    </div>
  );
}

/** Says what was saved and where it went. */
export function SavedNote({ petId, count }: { petId: string; count: number }) {
  const t = useTranslations("owner.records");
  return count > 0 && <Banner action={<Link href={`/app/pets/${petId}?tab=timeline`} className={bannerLink}>{t("see_timeline")}</Link>}>{t("saved_count", { count })}</Banner>;
}
