"use client";

import { ClockAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { lockConsole } from "@/lib/actions/auth/sign-in";
import { idleState, LAST_ACTIVITY_KEY } from "@/lib/auth/idle";

const CHECK_EVERY_MS = 15_000;
const SAVE_EVERY_MS = 5_000;
// Screen readers often send only clicks and focus changes.
const ACTIVITY = ["pointerdown", "pointermove", "keydown", "click", "focusin"] as const;

/** Locks the console after 30 minutes without use, counted across all open tabs. */
export function IdleLock() {
  const t = useTranslations("console");
  const [isWarning, setIsWarning] = useState(false);
  const [, startLocking] = useTransition();

  useEffect(() => {
    let savedAt = 0;
    let isLocking = false;

    const check = () => {
      const state = idleState(Number(localStorage.getItem(LAST_ACTIVITY_KEY)), Date.now());
      setIsWarning(state === "warning");
      if (state === "idle" && !isLocking) {
        isLocking = true;
        startLocking(() => lockConsole());
      }
      return state;
    };
    const save = () => {
      savedAt = Date.now();
      localStorage.setItem(LAST_ACTIVITY_KEY, String(savedAt));
      setIsWarning(false);
    };
    const onActivity = () => {
      if (Date.now() - savedAt < SAVE_EVERY_MS) return;
      // Checked before saving, so the key press that wakes a sleeping laptop locks it instead of keeping it open.
      if (check() !== "idle") save();
    };

    if (localStorage.getItem(LAST_ACTIVITY_KEY) === null) save();
    else onActivity();

    const timer = setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", check);
    for (const event of ACTIVITY) window.addEventListener(event, onActivity);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      for (const event of ACTIVITY) window.removeEventListener(event, onActivity);
    };
  }, []);

  return (
    <div role="alert" className="fixed inset-x-0 bottom-0 z-50">
      {isWarning && (
        <p className="flex gap-3 border-t border-warning-foreground bg-warning px-4 py-4 text-sm text-warning-foreground md:px-6">
          <ClockAlertIcon aria-hidden strokeWidth={1.5} className="size-5 shrink-0" />
          {t("idleWarning")}
        </p>
      )}
    </div>
  );
}
