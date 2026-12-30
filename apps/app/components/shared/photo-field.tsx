"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { FileInput } from "@/components/ui/file-input";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { Avatar } from "./avatar";
import { Problem } from "./problem";

/** One photo with its preview. A file that can't be opened is named, and the photo from before stays. */
export function PhotoField({ label, name, photo, onChange }: { label: string; name: string; photo: string | null; onChange: (photo: string | null) => void }) {
  const t = useTranslations("shared.common");
  const [failed, setFailed] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const remove = () => {
    if (input.current) input.current.value = ""; // so the same file can be chosen again
    input.current?.focus();
    setFailed(null);
    onChange(null);
  };
  return (
    <div className="flex items-center gap-4">
      <Avatar name={name || "?"} photo={photo} className="size-20 text-[1.75rem]" />
      <div className="grid min-w-0 flex-1 justify-items-start">
        <label className="grid w-full min-w-0 gap-1 text-sm font-medium">
          {label}
          <FileInput
            ref={input}
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                onChange(await shrinkPhoto(file, 512));
                setFailed(null);
              } catch {
                setFailed(file.name);
              }
            }}
          />
          <span role="alert">{failed && <Problem>{t("photo_failed", { file: failed })}</Problem>}</span>
        </label>
        {photo && <Button variant="link" size="flush" onClick={remove}>{t("remove_photo")}</Button>}
      </div>
    </div>
  );
}
