"use client";

import { useState } from "react";
import { SendHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";
import { sendMessage } from "@/lib/actions/owner";
import { PhotoPicker, type PickedFile } from "./photo-picker";

/** One box: the text, the photos and the button. */
export function Composer({ threadId }: { threadId: string }) {
  const t = useTranslations("owner.messages");
  const [body, setBody] = useState("");
  const [photos, setPhotos] = useState<PickedFile[]>([]);
  const { run, pending, error } = useRun();
  const images = photos.flatMap((p) => p.preview ?? []);
  const empty = !body.trim() && !images.length;

  // The box empties at once, so the next message can be typed while this one is on its way. It comes back if sending fails.
  const send = () => {
    setBody("");
    setPhotos([]);
    const giveBack = () => { setBody((now) => now || body); setPhotos((now) => (now.length ? now : photos)); };
    run(async () => {
      try {
        const result = await sendMessage(threadId, { body, photos: images });
        if (!result.ok) giveBack();
        return result;
      } catch (cause) {
        giveBack();
        throw cause;
      }
    }, undefined, t("sent"));
  };

  return (
    <form
      className="grid gap-2 border-t px-3 py-3 md:px-8 md:py-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!empty) send();
      }}
    >
      <ActionError error={error} />
      <div className="flex flex-wrap items-center gap-x-2 rounded-2xl border border-input bg-card p-2 focus-within:border-primary focus-within:outline-2 focus-within:outline-ring">
        <label htmlFor="message" className="sr-only">{t("write")}</label>
        <textarea
          id="message"
          rows={1}
          maxLength={2000}
          placeholder={t("placeholder")}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            // On a phone Enter starts a new line, as in every other app there. A word still being composed is not finished yet.
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || !matchMedia("(pointer: fine)").matches) return;
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }}
          className="order-1 field-sizing-content max-h-40 min-h-11 w-full resize-none bg-transparent px-2 py-2.5 outline-none placeholder:text-muted-foreground"
        />
        <PhotoPicker compact label={t("add_photos")} hint={t("photos_hint")} value={photos} onChange={setPhotos} />
        {pending ? <p className="order-3 mr-auto text-xs text-muted-foreground">{t("sending")}</p> : <p className="order-3 mr-auto text-xs text-muted-foreground pointer-coarse:hidden max-md:hidden">{t("enter_hint")}</p>}
        <Button type="submit" className="order-4 ml-auto" disabled={empty}>{t("send")}<SendHorizontal aria-hidden strokeWidth={1.5} /></Button>
      </div>
    </form>
  );
}
