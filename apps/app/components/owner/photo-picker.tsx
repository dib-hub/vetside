"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { Problem } from "@/components/shared/problem";
import { textLink } from "@/components/shared/text-link";
import { FileInput } from "@/components/ui/file-input";
import { MAX_MESSAGE_PHOTOS } from "@repo/core/owner/logic";

export type PickedFile = { name: string; preview: string | null };

export function PhotoPicker({ label, hint, video = false, value, onChange }: { label: string; hint: string; video?: boolean; value: PickedFile[]; onChange: (files: PickedFile[]) => void }) {
  const t = useTranslations("shared.common");
  const id = useId();
  const [failed, setFailed] = useState<string[]>([]);
  const [leftOut, setLeftOut] = useState(0);
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <FileInput
        id={id}
        multiple
        accept={`image/jpeg,image/png,image/webp${video ? ",video/*" : ""}`}
        aria-describedby={`${id}-hint`}
        onChange={async (e) => {
          const chosen = [...(e.target.files ?? [])];
          const files = chosen.slice(0, MAX_MESSAGE_PHOTOS - value.length);
          e.target.value = "";
          const added: PickedFile[] = [];
          const unreadable: string[] = [];
          for (const f of files) {
            try {
              added.push({ name: f.name, preview: video && !f.type.startsWith("image/") ? null : await shrinkPhoto(f, 800) });
            } catch {
              unreadable.push(f.name);
            }
          }
          setFailed(unreadable);
          setLeftOut(chosen.length - files.length);
          onChange([...value, ...added]);
        }}
      />
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</p>
      <div role="alert">{failed.map((file) => <Problem key={file}>{t("photo_failed", { file })}</Problem>)}{leftOut > 0 && value.length > 0 && <Problem>{t("photos_left_out", { count: leftOut, max: MAX_MESSAGE_PHOTOS })}</Problem>}</div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((p, i) => (
            <li key={`${p.name}-${i}`} className="flex items-center gap-2 rounded-lg border bg-card py-1 pr-1 pl-2 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
              {p.preview && <img src={p.preview} alt="" className="size-10 rounded object-cover" />}
              <span className="max-w-32 truncate">{p.name}</span>
              <button type="button" className={`${textLink} px-2`} onClick={() => onChange(value.filter((_, n) => n !== i))}>{t("remove")}<span className="sr-only"> {p.name}</span></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
