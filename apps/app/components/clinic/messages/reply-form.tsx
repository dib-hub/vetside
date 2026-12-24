import { ImagePlusIcon, MessageSquareQuoteIcon, XIcon } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { FieldError, TextareaField } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { Message, Template } from "@/lib/clinic/data";
import { IMAGE_TYPES, isUsableImage } from "@/lib/clinic/image-file";
import { MAX_MESSAGE, MAX_PHOTOS } from "@/lib/clinic/messages";
import { messageBodySchema, type SetupError } from "@/lib/clinic/setup-schemas";
import { fillTemplate, type TemplateField } from "@/lib/clinic/template";

export type Draft = Pick<Message, "body" | "photos">;
export const EMPTY_DRAFT: Draft = { body: "", photos: [] };

/** Writes a reply with text, photos or both. The parent keeps the draft. */
export function ReplyForm({
  draft,
  onDraft,
  onSend,
  savedReplies,
  names,
}: {
  draft: Draft;
  onDraft: (changes: Partial<Draft>) => void;
  onSend: (reply: Draft) => void;
  savedReplies: Template[];
  /** What fills in a saved reply. The visit time is empty when the conversation is not about a visit. */
  names: Record<Exclude<TemplateField, "link" | "visit_time">, string> & { visit_time?: string };
}) {
  const t = useTranslations();
  const text = useRef<HTMLTextAreaElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const addPhotos = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState<{ field: "body" | "photos"; key: SetupError } | null>(null);
  const [wasSent, setWasSent] = useState(false);
  const { body, photos } = draft;
  const left = MAX_MESSAGE - body.length;

  function change(next: Partial<Draft>) {
    setError(null);
    setWasSent(false);
    onDraft(next);
  }

  function insert(reply: Template) {
    const filled = fillTemplate(reply.body, {
      ...names,
      visit_time: names.visit_time ?? t("inbox.visitTime"),
      // shortcut: a made-up address, fill in the real booking page when owners have one.
      link: t("setup.templates.sample.link"),
    });
    change({ body: body.trim() ? `${body.trimEnd()}\n\n${filled}` : filled });
  }

  async function add(chosen: File[]) {
    const isUsable = await Promise.all(chosen.map(isUsableImage));
    const usable = chosen.filter((_, index) => isUsable[index]);
    const room = MAX_PHOTOS - photos.length;
    change({ photos: [...photos, ...usable.slice(0, room).map((file) => ({ name: file.name, url: URL.createObjectURL(file) }))] });
    if (usable.length < chosen.length) setError({ field: "photos", key: "messagePhoto" });
    else if (usable.length > room) setError({ field: "photos", key: "tooManyPhotos" });
  }

  function remove(index: number) {
    const { url } = photos[index];
    if (url) URL.revokeObjectURL(url);
    change({ photos: photos.filter((_, other) => other !== index) });
    addPhotos.current?.focus();
  }

  function send(event: React.FormEvent) {
    event.preventDefault();
    const parsed = messageBodySchema.safeParse(body);
    const key = !parsed.success ? "tooLong" : !parsed.data && photos.length === 0 ? "messageOrPhoto" : null;
    text.current?.focus();
    if (key || !parsed.success) return setError({ field: "body", key: key ?? "tooLong" });
    onSend({ body: parsed.data, photos });
    onDraft(EMPTY_DRAFT);
    setError(null);
    setWasSent(true);
  }

  return (
    <form noValidate method="post" onSubmit={send} className="flex flex-col gap-4 border-t border-border pt-6">
      <TextareaField
        ref={text}
        label={t("inbox.reply", { owner: names.owner_name })}
        hint={left > 200 ? undefined : left >= 0 ? t("inbox.left", { count: left }) : t("inbox.tooMany", { count: -left, limit: MAX_MESSAGE })}
        error={error?.field === "body" ? t(`setup.errors.${error.key}`) : undefined}
        rows={4}
        name="body"
        value={body}
        onChange={(event) => change({ body: event.target.value })}
      />
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {photos.map(({ name, url }, index) => (
            <li key={url} className="flex max-w-full items-center gap-2 rounded-md border border-border bg-card pl-2 text-sm text-card-foreground">
              {url && <Image src={url} alt="" width={40} height={40} unoptimized className="size-10 rounded-sm object-cover" />}
              <span className="max-w-40 truncate">{name}</span>
              <button
                type="button"
                aria-label={t("inbox.removePhoto", { name })}
                onClick={() => remove(index)}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-md outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground"
              >
                <XIcon aria-hidden strokeWidth={1.5} className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error?.field === "photos" && <FieldError>{t(`setup.errors.${error.key}`)}</FieldError>}
      <p role="status" className="sr-only">
        {photos.length > 0 && t("inbox.chosen", { count: photos.length })}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit">{t("inbox.send")}</Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline">
              <MessageSquareQuoteIcon aria-hidden strokeWidth={1.5} />
              {t("inbox.savedReply")}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              text.current?.focus();
            }}
          >
            {savedReplies.map((reply) => (
              <DropdownMenuItem key={reply.id} className="pl-3" onSelect={() => insert(reply)}>
                {reply.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          ref={addPhotos}
          type="button"
          variant="outline"
          aria-describedby="photo-limit"
          onClick={() => files.current?.click()}
        >
          <ImagePlusIcon aria-hidden strokeWidth={1.5} />
          {t("inbox.addPhotos")}
        </Button>
        <input
          ref={files}
          type="file"
          hidden
          multiple
          accept={IMAGE_TYPES.join()}
          onChange={(event) => {
            const chosen = [...(event.target.files ?? [])];
            // The same file can be chosen again after it was removed.
            event.target.value = "";
            if (chosen.length > 0) void add(chosen);
          }}
        />
      </div>
      <p role="status" className="text-sm empty:sr-only">
        {wasSent && t("inbox.sent")}
      </p>
      <div className="text-sm text-muted-foreground">
        <p id="photo-limit">{t("inbox.photoLimit")}</p>
        <p>{t("inbox.demo")}</p>
      </div>
    </form>
  );
}
