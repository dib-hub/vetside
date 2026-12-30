"use client";

import { useId, useState, type ChangeEvent } from "react";
import { ImagePlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { Problem } from "@/components/shared/problem";
import { textLink } from "@/components/shared/text-link";
import { FileInput } from "@/components/ui/file-input";
import { MAX_MESSAGE_PHOTOS } from "@repo/core/owner/logic";

export type PickedFile = { name: string; preview: string | null };

/** `compact` is an icon and small pictures for inside the message box, which sets the order of its parts. */
export function PhotoPicker({ label, hint, video = false, compact = false, value, onChange }: { label: string; hint: string; video?: boolean; compact?: boolean; value: PickedFile[]; onChange: (files: PickedFile[]) => void }) {
  const t = useTranslations("shared.common");
  const id = useId();
  const [failed, setFailed] = useState<string[]>([]);
  const [leftOut, setLeftOut] = useState(0);
  const accept = `image/jpeg,image/png,image/webp${video ? ",video/*" : ""}`;
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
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
  };
  const problems = <>{failed.map((file) => <Problem key={file}>{t("photo_failed", { file })}</Problem>)}{leftOut > 0 && value.length > 0 && <Problem>{t("photos_left_out", { count: leftOut, max: MAX_MESSAGE_PHOTOS })}</Problem>}</>;
  const without = (i: number) => onChange(value.filter((_, n) => n !== i));

  if (compact)
    return (
      <>
        <label className="order-2 grid size-11 cursor-pointer place-items-center rounded-xl text-primary hover:bg-muted active:bg-muted has-focus-visible:outline-2 has-focus-visible:outline-ring">
          <ImagePlus aria-hidden className="size-6" strokeWidth={1.5} />
          <span className="sr-only">{label}. {hint}</span>
          <input type="file" multiple accept={accept} onChange={pick} className="sr-only" />
        </label>
        <div role="alert" className="w-full px-2 not-empty:pt-1">{problems}</div>
        {value.length > 0 && (
          <ul className="flex w-full flex-wrap gap-2 p-2">
            {value.map((p, i) => (
              <li key={`${p.name}-${i}`} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
                {p.preview && <img src={p.preview} alt={p.name} className="size-16 rounded-lg object-cover" />}
                <button type="button" onClick={() => without(i)} className="absolute -top-3 -right-3 grid size-11 place-items-center rounded-full">
                  <span className="grid size-6 place-items-center rounded-full bg-inverse text-inverse-foreground"><X aria-hidden className="size-4" strokeWidth={1.5} /></span>
                  <span className="sr-only">{t("remove")} {p.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <FileInput
        id={id}
        multiple
        accept={accept}
        aria-describedby={`${id}-hint`}
        onChange={pick}
      />
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</p>
      <div role="alert">{problems}</div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((p, i) => (
            <li key={`${p.name}-${i}`} className="flex items-center gap-2 rounded-lg border bg-card py-1 pr-1 pl-2 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
              {p.preview && <img src={p.preview} alt="" className="size-10 rounded object-cover" />}
              <span className="max-w-32 truncate">{p.name}</span>
              <button type="button" className={`${textLink} px-2`} onClick={() => without(i)}>{t("remove")}<span className="sr-only"> {p.name}</span></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
