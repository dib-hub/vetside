"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { Textarea } from "@/components/ui/textarea";
import { sendMessage } from "@/lib/actions/owner";
import { aria, Field } from "@/components/shared/field";
import { ActionError } from "@/components/shared/problem";
import { PhotoPicker, type PickedFile } from "./photo-picker";
import { useRun } from "@/components/shared/use-run";

export function Composer({ threadId }: { threadId: string }) {
  const t = useTranslations("owner.messages");
  const [body, setBody] = useState("");
  const [photos, setPhotos] = useState<PickedFile[]>([]);
  const { run, pending, error } = useRun();
  const images = photos.flatMap((p) => p.preview ?? []);
  return (
    <form
      className="grid gap-3 border-t pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (body.trim() || images.length) run(() => sendMessage(threadId, { body, photos: images }), () => { setBody(""); setPhotos([]); }, t("sent"));
      }}
    >
      <Field id="message" label={t("write")}><Textarea {...aria("message")} rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
      <PhotoPicker label={t("add_photos")} hint={t("photos_hint")} value={photos} onChange={setPhotos} />
      <ActionError error={error} />
      <Button type="submit" className="sm:justify-self-start" disabled={pending || !(body.trim() || images.length)}>{pending ? t("sending") : t("send")}</Button>
    </form>
  );
}
