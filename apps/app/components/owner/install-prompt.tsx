"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { turnOnVisitAlerts } from "@/lib/actions/owner";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { textLink } from "@/components/shared/text-link";
import { useRun } from "@/components/shared/use-run";

type InstallEvent = Event & { prompt: () => Promise<void> };
let saved: InstallEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

// The browser offers this once, early. Keep it until the first paid booking, as the spec asks.
if (typeof window !== "undefined")
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    saved = e as InstallEvent;
    changed();
  });

/** Render this in the owner layout so the listener above is loaded on every page. */
export const CatchInstall = () => null;

const mode = () => (matchMedia("(display-mode: standalone)").matches ? "none" : saved ? "prompt" : /iPhone|iPad/.test(navigator.userAgent) ? "ios" : "none");

export function InstallPrompt() {
  const t = useTranslations("owner.install");
  const how = useSyncExternalStore(subscribe, mode, () => "none");
  if (how === "none") return null;
  return (
    <Panel className="grid justify-items-start gap-2">
      <p className="font-display text-xl">{t("title")}</p>
      <p className="text-muted-foreground">{t(how === "ios" ? "ios" : "body")}</p>
      {how === "prompt" && <Button variant="outline" onClick={async () => { await saved?.prompt(); saved = null; changed(); }}>{t("add")}</Button>}
    </Panel>
  );
}

const canNotify = () => ("Notification" in window ? Notification.permission : "unsupported");

/** Asks for permission only after a tap, then turns on push alerts for visits. `inSettings` leaves out the link to Settings. */
// shortcut: only asks the browser, add the service worker and push subscription once lib/push exists
export function NotifyMe({ inSettings }: { inSettings?: boolean }) {
  const t = useTranslations("owner.install");
  const initial = useSyncExternalStore(subscribe, canNotify, () => "unsupported");
  const [answer, setAnswer] = useState<string | null>(null);
  const [on, setOn] = useState(false);
  const { run, pending, error } = useRun();
  const state = answer ?? initial;
  if (state === "unsupported" || (state === "granted" && !answer)) return null;
  return (
    <Panel className="flex flex-wrap items-center justify-between gap-3">
      <p role="status">{t(on ? "notify_on" : state === "denied" ? "notify_blocked" : "notify_body")}</p>
      {on && !inSettings && <Link href="/app/settings" className={textLink}>{t("notify_choose")}</Link>}
      {!on && state !== "denied" && (
        <Button variant="outline" disabled={pending} onClick={async () => {
          const next = await Notification.requestPermission();
          setAnswer(next);
          if (next === "granted") run(turnOnVisitAlerts, () => setOn(true));
        }}>{t("notify_me")}</Button>
      )}
      <ActionError error={error} />
    </Panel>
  );
}
