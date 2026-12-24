"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Button } from "@/components/shared/button";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;

const fade = "transition-opacity duration-200 ease-out starting:opacity-0";

export function DialogContent({ title, description, className, children }: { title: ReactNode; description?: ReactNode; className?: string; children: ReactNode }) {
  const t = useTranslations("shared.common");
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={cn("fixed inset-0 z-50 bg-inverse/60", fade)} />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        {...(description ? {} : { "aria-describedby": undefined })} // Radix warns about a missing description unless told there is none
        className={cn("fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-1/2 grid-cols-[minmax(0,1fr)] gap-4 overflow-y-auto rounded-3xl bg-popover p-6 text-base text-popover-foreground outline-none md:p-8", fade, className)}
      >
        <div className="grid gap-2">
          <div className="flex items-start justify-between gap-2">
            <DialogPrimitive.Title className="pt-2 font-display text-[1.75rem] leading-9">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close asChild><Button variant="ghost" size="icon" aria-label={t("close")}><X aria-hidden strokeWidth={1.5} /></Button></DialogPrimitive.Close>
          </div>
          {description && <DialogPrimitive.Description className="text-muted-foreground">{description}</DialogPrimitive.Description>}
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export const DialogFooter = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("flex flex-wrap justify-end gap-2", className)} {...props} />;
