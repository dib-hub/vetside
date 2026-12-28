"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { Button } from "@/components/shared/button";
import { Textarea } from "@/components/ui/textarea";
import { saveCareCard } from "@/lib/actions/owner";
import { careCardSchema } from "@repo/core/owner/schemas";
import type { CareCard as Card } from "@/lib/owner/types";
import { aria, Field } from "@/components/shared/field";
import { LinkButton } from "@/components/shared/link-button";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";

const PARTS = ["feeding", "medicines", "behaviour", "contacts"] as const;

export function CareCardView({ card }: { card: Card }) {
  const t = useTranslations("owner.care");
  return (
    <Panel className="@container">
      <dl className="grid gap-4 @2xl:grid-cols-2">
        {PARTS.map((p) => (
          <div key={p}>
            <dt className="font-display text-lg">{t(p)}</dt>
            <dd className={card[p] ? "max-w-lg whitespace-pre-line" : "text-muted-foreground"}>{card[p] || t("nothing_yet")}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

export function CareCard({ petId, card, name, canShare }: { petId: string; card: Card; name: string; canShare: boolean }) {
  const t = useTranslations("owner.care");
  const common = useTranslations("shared.common");
  const [editing, setEditing] = useState(false);
  const { run, pending, error } = useRun();
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(careCardSchema), defaultValues: card });

  if (!editing)
    return (
      <div className="grid gap-4">
        <p className="text-muted-foreground">{t("intro", { name })}</p>
        <CareCardView card={card} />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => { reset(card); setEditing(true); }}>{t("edit")}</Button>
          {canShare && <LinkButton variant="ghost" href={`/app/share?pet=${petId}&scope=care_card`}>{t("share")}</LinkButton>}
        </div>
      </div>
    );
  return (
    <form noValidate className="grid gap-4" onSubmit={handleSubmit((v) => run(() => saveCareCard(petId, v), () => setEditing(false), t("saved")))}>
      <div className="grid gap-4 lg:grid-cols-2">
      {PARTS.map((p) => (
        <Field key={p} id={p} label={t(p)} hint={t(`${p}_hint`)} error={errors[p]?.message}>
          <Textarea {...aria(p, errors[p])} {...register(p)} rows={3} />
        </Field>
      ))}
      </div>
      <ActionError error={error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>{pending ? t("saving") : t("save")}</Button>
        <Button variant="outline" disabled={pending} onClick={() => setEditing(false)}>{common("go_back")}</Button>
      </div>
    </form>
  );
}
