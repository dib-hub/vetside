"use client";

import { XIcon } from "lucide-react";
import { Dialog } from "radix-ui";
import { cn } from "@/lib/utils";

export const Sheet = Dialog.Root;
export const SheetTrigger = Dialog.Trigger;
export const SheetClose = Dialog.Close;
export const SheetTitle = Dialog.Title;
export const SheetDescription = Dialog.Description;

export function SheetContent({
  className,
  children,
  closeLabel,
  ...props
}: React.ComponentProps<typeof Dialog.Content> & { closeLabel: string }) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-inverse/60 transition-opacity duration-200 ease-out starting:opacity-0" />
      <Dialog.Content
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-y-auto overscroll-contain transition-transform duration-200 ease-out motion-reduce:transition-none starting:-translate-x-full",
          className,
        )}
        {...props}
      >
        {children}
        <Dialog.Close
          aria-label={closeLabel}
          className="absolute top-3 right-3 inline-flex size-11 items-center justify-center rounded-md opacity-80 outline-none hover:opacity-100 active:opacity-60 focus-visible:ring-2 focus-visible:ring-current"
        >
          <XIcon aria-hidden strokeWidth={1.5} className="size-5" />
        </Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
