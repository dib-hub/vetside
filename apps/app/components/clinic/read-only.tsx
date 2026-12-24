"use client";

import { LockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, useContext } from "react";

const ReadOnlyContext = createContext(false);

/** Tells the forms inside that the plan is not paid. StaffOnly puts it around every console screen. */
export function ReadOnlyProvider({ isReadOnly, children }: { isReadOnly: boolean; children: React.ReactNode }) {
  return <ReadOnlyContext value={isReadOnly}>{children}</ReadOnlyContext>;
}

export const useReadOnly = () => useContext(ReadOnlyContext);

/** Takes the place of what changes something while the console is read only. */
export function ReadOnlyNote() {
  const t = useTranslations("billing");
  return (
    <p className="flex max-w-prose items-start gap-2 text-sm">
      <LockIcon aria-hidden strokeWidth={1.5} className="mt-0.5 size-4 shrink-0" />
      {t("readOnly")}
    </p>
  );
}
