"use client";

import { useTranslations } from "next-intl";
import { useRef } from "react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/** Slides in from the right for one visit or one form. */
export function SidePanel({
  title,
  about,
  isOpen,
  onClose,
  focusAfter,
  children,
}: {
  title: string;
  about: string;
  isOpen: boolean;
  onClose: () => void;
  /** Id of what gets the focus when the button that opened the panel is gone. */
  focusAfter: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("common");
  const openedFrom = useRef<HTMLElement | null>(null);
  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        closeLabel={t("close")}
        className="right-0 left-auto w-full max-w-md overflow-hidden border-l border-border bg-popover text-popover-foreground outline-none starting:translate-x-full"
        onOpenAutoFocus={() => {
          openedFrom.current = document.activeElement as HTMLElement | null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const opener = openedFrom.current;
          // A moved visit is drawn again in its new place, under the same id.
          const target = opener?.isConnected ? opener : document.getElementById(opener?.id ?? "");
          (target ?? document.getElementById(focusAfter))?.focus();
        }}
      >
        <div className="flex flex-col gap-1 border-b border-border py-4 pr-16 pl-6">
          <SheetTitle className="font-display text-xl">{title}</SheetTitle>
          <SheetDescription className="text-sm text-muted-foreground">{about}</SheetDescription>
        </div>
        <div className="flex flex-col gap-6 overflow-y-auto overscroll-contain p-6">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
