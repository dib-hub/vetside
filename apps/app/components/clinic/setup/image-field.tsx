"use client";

import { ImageIcon } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { FieldError } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import { IMAGE_TYPES, isUsableImage } from "@/lib/clinic/image-file";

/** Picks and previews a logo or photo. */
// shortcut: the picture stays in this tab, upload it to storage when the backend exists.
export function ImageField({ label }: { label: string }) {
  const t = useTranslations("setup");
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [picture, setPicture] = useState<{ url: string; name: string } | null>(null);
  const [isRefused, setIsRefused] = useState(false);

  async function choose(file: File | undefined) {
    if (!file) return;
    const isUsable = await isUsableImage(file);
    setIsRefused(!isUsable);
    if (!isUsable) return;
    if (picture) URL.revokeObjectURL(picture.url);
    setPicture({ url: URL.createObjectURL(file), name: file.name });
  }

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <p aria-hidden className="text-sm font-medium">
        {label}
      </p>
      <div className="flex items-center gap-4">
        <span className="flex size-16 items-center justify-center overflow-hidden rounded-md border border-border bg-card text-muted-foreground">
          {picture ? (
            <Image src={picture.url} alt="" width={64} height={64} unoptimized className="size-full object-contain" />
          ) : (
            <ImageIcon aria-hidden strokeWidth={1.5} className="size-6" />
          )}
        </span>
        <Button type="button" variant="outline" aria-describedby={hintId} onClick={() => input.current?.click()}>
          {t("profile.chooseImage")}
        </Button>
        <input
          ref={input}
          type="file"
          hidden
          accept={IMAGE_TYPES.join()}
          onChange={(event) => choose(event.target.files?.[0])}
        />
      </div>
      <p id={hintId} className="text-sm text-muted-foreground">
        {t("imageHint")}
      </p>
      <p role="status" className="text-sm wrap-break-word empty:sr-only">
        {picture && t("imageChosen", { name: picture.name })}
      </p>
      {isRefused && <FieldError>{t("errors.image")}</FieldError>}
    </div>
  );
}
