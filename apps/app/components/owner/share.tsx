"use client";

import { useState } from "react";
import QRCode from "qrcode";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { Input } from "@/components/ui/input";
import { createShareLink, revokeShareLink } from "@/lib/actions/owner";
import { SHARE_SCOPES } from "@repo/core/owner/schemas";
import type { Pet, ShareScope } from "@/lib/owner/types";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Choices } from "@/components/shared/choices";
import { aria, Field } from "@/components/shared/field";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";

const EXPIRY = [["hours_24", 24], ["days_7", 168], ["days_30", 720]] as const;

export function NewShareLink({ pets, initialPet, initialScope }: { pets: Pet[]; initialPet: string; initialScope: ShareScope }) {
  const t = useTranslations("owner.share");
  const [petId, setPetId] = useState(initialPet);
  const [scope, setScope] = useState(initialScope);
  const [hours, setHours] = useState<(typeof EXPIRY)[number][0]>("days_7");
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState<"copied" | "copy_failed" | null>(null);
  const { run, pending, error } = useRun();

  if (url)
    return (
      <Panel className="grid justify-items-center gap-4 py-6">
        <h2 className="font-display text-xl">{t("ready")}</h2>
        <QrCode value={url} label={t("qr_label")} />
        <p className="max-w-sm text-center text-muted-foreground">{t("shown_once")}</p>
        <p role="status" className="text-sm font-medium">{copied && t(copied)}</p>
        <Field id="link" label={t("link")} className="w-full"><Input {...aria("link")} readOnly value={url} onFocus={(e) => e.target.select()} /></Field>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => navigator.clipboard.writeText(url).then(() => setCopied("copied"), () => setCopied("copy_failed"))}>{t("copy")}</Button>
          <Button variant="outline" onClick={() => { setUrl(null); setCopied(null); }}>{t("make_another")}</Button>
        </div>
      </Panel>
    );
  return (
    <Panel className="grid gap-4">
      {pets.length > 1 && <Choices legend={t("pet")} name="pet" value={petId} onChange={setPetId} options={pets.map((p) => ({ value: p.id, label: p.name }))} />}
      <Choices legend={t("what")} name="scope" stacked value={scope} onChange={setScope} options={SHARE_SCOPES.map((s) => ({ value: s, label: t(`scope_${s}`), note: t(`scope_${s}_note`) }))} />
      <Choices legend={t("how_long")} name="hours" value={hours} onChange={setHours} options={EXPIRY.map(([key]) => ({ value: key, label: t(key) }))} />
      <ActionError error={error} />
      <Button className="sm:justify-self-start" disabled={pending} onClick={() => run(() => createShareLink(petId, scope, EXPIRY.find(([key]) => key === hours)?.[1] ?? 24), (made) => setUrl(made.url))}>{t("create")}</Button>
    </Panel>
  );
}

/** Always black on white, so phone cameras can read it in dark mode too. */
export function QrCode({ value, label }: { value: string; label: string }) {
  const { size, data } = QRCode.create(value).modules;
  const squares = Array.from(data, (on, i) => (on ? `M${i % size} ${Math.floor(i / size)}h1v1h-1z` : "")).join("");
  return (
    <svg role="img" aria-label={label} viewBox={`-3 -3 ${size + 6} ${size + 6}`} shapeRendering="crispEdges" className="w-56">
      <rect x="-3" y="-3" width="100%" height="100%" fill="white" />
      <path d={squares} fill="black" />
    </svg>
  );
}

export function RevokeLink({ id }: { id: string }) {
  const t = useTranslations("owner.share");
  return <ConfirmButton label={t("revoke")} title={t("revoke_title")} body={t("revoke_body")} confirm={t("revoke")} action={() => revokeShareLink(id)} />;
}
