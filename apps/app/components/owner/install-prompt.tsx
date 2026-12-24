"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { Panel } from "@/components/shared/panel";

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

/** Asks for permission only after a tap. */
// shortcut: only asks the browser, add the service worker and push subscription once lib/push exists
export function NotifyMe() {
  const t = useTranslations("owner.install");
  const initial = useSyncExternalStore(subscribe, canNotify, () => "unsupported");
  const [answer, setAnswer] = useState<string | null>(null);
  const state = answer ?? initial;
  if (state === "unsupported" || (state === "granted" && !answer)) return null;
  return (
    <Panel className="flex flex-wrap items-center justify-between gap-3">
      <p>{t(state === "granted" ? "notify_on" : state === "denied" ? "notify_blocked" : "notify_body")}</p>
      {state === "default" && <Button variant="outline" onClick={async () => setAnswer(await Notification.requestPermission())}>{t("notify_me")}</Button>}
    </Panel>
  );
}
