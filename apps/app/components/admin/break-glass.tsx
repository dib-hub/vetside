"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { KeyRound } from "lucide-react";
import { catchError } from "next/error";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/shared/banner";
import { aria, Field } from "@/components/shared/field";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { useNow } from "@/components/shared/use-now";
import { focusFirstProblem, useRun } from "@/components/shared/use-run";
import { Button } from "@/components/shared/button";
import { NativeSelect } from "@/components/shared/native-select";
import { Textarea } from "@/components/ui/textarea";
import { getOpenAccess, startBreakGlass } from "@/lib/actions/admin";
import { BREAK_GLASS_MINUTES } from "@/lib/admin/logic";
import { reason as reasonSchema } from "@/lib/admin/schemas";
import type { BreakGlass } from "@/lib/admin/types";

export function BreakGlassForm({ clinics, initial }: { clinics: { id: string; name: string }[]; initial: string }) {
  const t = useTranslations("admin.glass");
  const [clinic, setClinic] = useState(initial);
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const { run, pending, error } = useRun();
  const parsed = reasonSchema.safeParse(text);
  const problem = tried && !parsed.success ? parsed.error.issues[0].message : undefined;
  const noClinic = tried && !clinic ? "required" : undefined;
  return (
    <Panel className="max-w-xl">
      <form noValidate className="grid gap-6" onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        focusFirstProblem(e.currentTarget);
        if (clinic && parsed.success) run(() => startBreakGlass(clinic, text));
      }}>
        <Field id="clinic" label={t("clinic")} error={noClinic}>
          <NativeSelect {...aria("clinic", noClinic)} value={clinic} onChange={(e) => setClinic(e.target.value)}>
            <option value="">{t("choose")}</option>
            {clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NativeSelect>
        </Field>
        <Field id="reason" label={t("why")} hint={t("why_hint")} error={problem}><Textarea {...aria("reason", problem)} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={3} /></Field>
        <ActionError error={error} />
        <Button type="submit" disabled={pending}>{pending ? t("opening") : t("open", { minutes: BREAK_GLASS_MINUTES })}</Button>
      </form>
    </Panel>
  );
}

export function OpenAccessBanner({ session, serverNow }: { session: BreakGlass; serverNow: number }) {
  const t = useTranslations("admin.glass");
  const router = useRouter();
  const left = Math.max(0, Math.ceil((Date.parse(session.expires_at) - useNow(serverNow, 1000)) / 1000));
  const over = left === 0;
  // Only the server ends a session. A fast clock on this computer must not hide the bar while access is still open.
  useEffect(() => {
    if (!over) return;
    router.refresh();
    const timer = setInterval(() => router.refresh(), 15_000);
    return () => clearInterval(timer);
  }, [over, router]);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-destructive px-4 py-3 text-destructive-foreground md:px-8">
      <KeyRound aria-hidden className="size-5 shrink-0" strokeWidth={1.5} />
      <p className="flex-1 basis-56">
        {t("banner", { clinic: session.clinic_name })} <span className="font-medium tabular-nums">{t("left", { time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` })}</span>
      </p>
    </div>
  );
}

/** Notices access opened or closed in another tab. Refreshes only then, because a refresh can restart a half-filled form. */
export function WatchOpenAccess({ shown }: { shown: string | null }) {
  const router = useRouter();
  useEffect(() => {
    const check = () => getOpenAccess().then((r) => { if (r.ok && r.data !== shown) router.refresh(); }, console.error);
    addEventListener("focus", check);
    return () => removeEventListener("focus", check);
  }, [router, shown]);
  return null;
}

/** Never hides a failure here: an admin must know that open access may not be shown. */
export const OpenAccessBoundary = catchError<{ children: ReactNode }>(() => <UnknownAccess />);

function UnknownAccess() {
  const t = useTranslations("admin.glass");
  return <Banner tone="danger">{t("unknown")}</Banner>;
}
