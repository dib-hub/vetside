"use client";

import { useRef, useState } from "react";
import { cn } from "cn";
import { Camera, FileUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { uploadRecords } from "@/lib/actions/owner";
import { MAX_FILE_BYTES, MAX_FILES, sniffFile } from "@repo/core/owner/logic";
import { Panel } from "@/components/shared/panel";
import { ActionError, Problem } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";

type Refused = { file: string; reason: "too_big" | "wrong_type" | "too_many" };

/** `quiet` while files wait for review, because confirming those comes first. */
export function RecordUpload({ petId, quiet }: { petId: string; quiet: boolean }) {
  const t = useTranslations("owner.records");
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [problems, setProblems] = useState<Refused[]>([]);
  const [waiting, setWaiting] = useState(false);
  const { run, pending, error } = useRun();

  async function add(files: File[]) {
    const bad: Refused[] = files.slice(MAX_FILES).map((f) => ({ file: f.name, reason: "too_many" }));
    const good: { name: string; type: NonNullable<ReturnType<typeof sniffFile>>; size: number }[] = [];
    for (const f of files.slice(0, MAX_FILES)) {
      const type = sniffFile(new Uint8Array(await f.slice(0, 16).arrayBuffer()));
      if (!type) bad.push({ file: f.name, reason: "wrong_type" });
      else if (f.size > MAX_FILE_BYTES) bad.push({ file: f.name, reason: "too_big" });
      else good.push({ name: f.name, type, size: f.size });
    }
    setProblems(bad);
    if (!good.length) return;
    if (!navigator.onLine) {
      setWaiting(true);
      await new Promise((resolve) => addEventListener("online", resolve, { once: true }));
      setWaiting(false);
    }
    run(() => uploadRecords(petId, good));
  }

  const input = (extra: object) => (
    <input
      type="file"
      className="hidden"
      onChange={(e) => {
        add([...(e.target.files ?? [])]);
        e.target.value = "";
      }}
      {...extra}
    />
  );

  return (
    <div className="grid gap-3">
      <Panel
        className={cn("grid justify-items-center gap-4 border border-dashed border-input py-8 text-center", over && "border-primary bg-accent")}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}
      >
        <FileUp aria-hidden className="size-8 text-primary" strokeWidth={1.5} />
        <p className="max-w-xs text-muted-foreground">{t("drop")}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant={quiet ? "outline" : "default"} disabled={pending} onClick={() => picker.current?.click()}>{pending ? t("uploading") : t("choose_files")}</Button>
          <Button variant="outline" disabled={pending} onClick={() => camera.current?.click()}><Camera aria-hidden strokeWidth={1.5} />{t("take_photo")}</Button>
        </div>
        {input({ ref: picker, multiple: true, accept: "application/pdf,image/jpeg,image/png,image/webp", "aria-label": t("choose_files") })}
        {input({ ref: camera, accept: "image/*", capture: "environment", "aria-label": t("take_photo") })}
      </Panel>
      <div role="status">{waiting && <p className="text-sm font-medium text-warning-foreground">{t("waiting_online")}</p>}</div>
      <ul role="alert" className="grid gap-1">
        {problems.map((p) => <li key={p.file + p.reason}><Problem>{t(p.reason, { file: p.file, max: MAX_FILES })}</Problem></li>)}
      </ul>
      <ActionError error={error} />
    </div>
  );
}
