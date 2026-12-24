"use client";

import { useTranslations } from "next-intl";
import { TextareaField } from "@/components/shared/form-fields";
import type { VisitNote } from "@/lib/clinic/data";
import { useVisitFile } from "../visit-files";

/** The note of a visit with the changes of this tab. Whoever writes first is its author. */
export function useVisitNote(visitId: string, saved: VisitNote | null, viewerId: string) {
  const [{ note }, changeFile] = useVisitFile(visitId, { note: saved });
  function saveNote(changes: Partial<VisitNote>) {
    const empty = { visitId, authorId: viewerId, body: "", ownerSummary: null, approvedById: null, sentAt: null };
    changeFile({ note: { ...(note ?? empty), ...changes } });
  }
  return [note, saveNote] as const;
}

/** The vet's own words, written in the workspace or during the call. */
export function VisitNotes({
  note,
  author,
  onChange,
}: {
  note: VisitNote | null;
  author: string;
  /** Left out when this person may only read. */
  onChange?: (body: string) => void;
}) {
  const t = useTranslations("visit.notes");
  return (
    <section aria-labelledby="notes-title" className="flex flex-col gap-3">
      <h2 id="notes-title" className="font-display text-xl">
        {t("title")}
      </h2>
      {onChange ? (
        <TextareaField
          label={t("label")}
          hint={t("hint")}
          rows={7}
          maxLength={10_000}
          value={note?.body ?? ""}
          // shortcut: keeps every letter in this tab, save a moment after the last one when the backend exists.
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <p className="max-w-prose text-sm wrap-break-word whitespace-pre-line">{note?.body || t("none")}</p>
      )}
      {note?.body && <p className="text-sm text-muted-foreground">{t("by", { name: author })}</p>}
    </section>
  );
}
