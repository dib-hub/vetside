"use client";

import { AlertDialog as Primitive } from "radix-ui";
import { Button } from "./button";

export const AlertDialog = Primitive.Root;
export const AlertDialogTrigger = Primitive.Trigger;

/** Asks before something is lost. The focus starts on the button that changes nothing. */
export function AlertDialogContent({
  title,
  body,
  cancelLabel,
  confirm,
  ...props
}: Omit<React.ComponentProps<typeof Primitive.Content>, "title"> & {
  title: string;
  body: string;
  cancelLabel: string;
  confirm: React.ReactElement;
}) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="fixed inset-0 z-50 bg-inverse/60 transition-opacity duration-200 ease-out starting:opacity-0" />
      <Primitive.Content
        className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-6 overflow-y-auto rounded-lg border border-border bg-popover p-6 text-popover-foreground outline-none"
        {...props}
      >
        <div className="flex flex-col gap-2">
          <Primitive.Title className="font-display text-xl">{title}</Primitive.Title>
          <Primitive.Description className="text-muted-foreground">{body}</Primitive.Description>
        </div>
        <div className="flex flex-wrap justify-end gap-3">
          <Primitive.Cancel asChild>
            <Button variant="outline">{cancelLabel}</Button>
          </Primitive.Cancel>
          <Primitive.Action asChild>{confirm}</Primitive.Action>
        </div>
      </Primitive.Content>
    </Primitive.Portal>
  );
}
