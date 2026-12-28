"use client";

import { useState } from "react";
import { Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/shared/button";
import { getJoinToken } from "@/lib/actions/owner";
import { canJoin, isUpcoming, showPhone } from "@repo/core/owner/logic";
import type { VisitRow } from "@/lib/owner/queries";
import { CameraCheck } from "./camera-check";
import { Page } from "@/components/owner/page";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { VisitTime } from "@/components/shared/time";
import { useNow } from "@/components/shared/use-now";
import { useRun } from "@/components/shared/use-run";

export function VideoRoom({ visit, serverNow, tz }: { visit: VisitRow; serverNow: number; tz: string }) {
  const t = useTranslations("owner.room");
  const now = useNow(serverNow, 5000);
  const { run, pending, error } = useRun();
  const [call, setCall] = useState<{ url: string; token: string } | "waiting" | null>(null);
  const { clinic } = visit;
  const back = { href: `/app/visits/${visit.id}`, label: t("back") };

  const phone = (
    <a href={`tel:${clinic.phone}`} className={buttonVariants({ variant: call ? "inverse" : "outline" })}>
      <Phone aria-hidden strokeWidth={1.5} />{t("call_clinic", { number: showPhone(clinic.phone) })}
    </a>
  );

  if (!call && !canJoin(visit, now))
    return (
      <Page narrow title={t("closed_title")} back={back}>
        <Panel className="grid gap-3">
          <p>{t(isUpcoming(visit, now) ? "closed_body" : "over")}</p>
          <p className="font-medium"><VisitTime at={visit.starts_at} tz={tz} clinicTz={clinic.timezone} /></p>
        </Panel>
        {phone}
      </Page>
    );

  if (!call)
    return (
      <Page narrow title={t("ready_title", { vet: visit.vet_name })} intro={t("ready_intro")} back={back}>
        <Panel><CameraCheck visitId={visit.id} /></Panel>
        <ActionError error={error} />
        <Button disabled={pending} onClick={() => run(() => getJoinToken(visit.id), (join) => setCall(join ?? "waiting"))}>{t("join")}</Button>
        {phone}
      </Page>
    );

  // shortcut: a waiting screen instead of the call, embed Daily Prebuilt here with daily-js once getJoinToken returns a link
  return (
    <main className="grid min-h-svh place-items-center bg-inverse px-6 py-12 text-center text-inverse-foreground">
      <div role="status" className="grid max-w-sm gap-4">
        <span aria-hidden className="mx-auto size-3 rounded-full bg-highlight" />
        <h1 className="font-display text-[1.75rem] leading-tight">{t("waiting_title")}</h1>
        <p className="text-inverse-foreground/80">{t("waiting_body", { vet: visit.vet_name, pet: visit.pet_name })}</p>
        <p className="mt-4 text-sm text-inverse-foreground/80">{t("trouble")}</p>
        {phone}
        <Button variant="inverse" onClick={() => setCall(null)}>{t("leave")}</Button>
      </div>
    </main>
  );
}
