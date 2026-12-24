"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FileInput } from "@/components/ui/file-input";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { Avatar } from "./avatar";
import { Problem } from "./problem";

/** One photo with its preview. A file that can't be opened is named, and the photo from before stays. */
export function PhotoField({ label, name, photo, onChange }: { label: string; name: string; photo: string | null; onChange: (photo: string) => void }) {
  const t = useTranslations("shared.common");
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-4">
      <Avatar name={name || "?"} photo={photo} className="size-20 text-[1.75rem]" />
      <label className="grid min-w-0 flex-1 gap-1 text-sm font-medium">
        {label}
        <FileInput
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
    </div>
  );
}
