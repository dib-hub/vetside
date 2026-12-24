"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { FieldError } from "@/components/shared/form-fields";
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/** A list the user can add to and remove from, such as locations, services or licenses. */
export function ItemList({
  items,
  title,
  removeLabel,
  addLabel,
  emptyText,
  error,
  onAdd,
  onRemove,
  children,
}: {
  items: { key: string }[];
  title: (number: number) => string;
  removeLabel: (number: number) => string;
  addLabel: string;
  emptyText: string;
  error?: string;
  onAdd: () => void;
  onRemove: (index: number) => void;
  children: (index: number) => React.ReactNode;
}) {
  const t = useTranslations("common");
  const addButton = useRef<HTMLButtonElement>(null);
  const wasRemoved = useRef(false);
  return (
    <div className="flex flex-col items-start gap-4">
      {items.length === 0 && <p className="text-sm text-muted-foreground">{emptyText}</p>}
      {items.map(({ key }, index) => (
        <fieldset key={key} className="w-full min-w-0 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-6">
          <legend className="sr-only">{title(index + 1)}</legend>
          <div className="mb-4 flex items-center justify-between gap-4">
            <p aria-hidden className="font-medium">
              {title(index + 1)}
            </p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="icon" type="button" aria-label={removeLabel(index + 1)}>
                  <Trash2Icon aria-hidden strokeWidth={1.5} />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent
                title={t("confirmRemove.title", { item: title(index + 1) })}
                body={t("confirmRemove.body")}
                cancelLabel={t("confirmRemove.cancel")}
                confirm={
                  <Button
                    variant="destructive"
                    onClick={() => {
                      wasRemoved.current = true;
                      onRemove(index);
                    }}
                  >
                    <Trash2Icon aria-hidden strokeWidth={1.5} />
                    {t("remove")}
                  </Button>
                }
                onCloseAutoFocus={(event) => {
                  // The button that opened this is gone with the item.
                  if (!wasRemoved.current) return;
                  wasRemoved.current = false;
                  event.preventDefault();
                  addButton.current?.focus();
                }}
              />
            </AlertDialog>
          </div>
          {children(index)}
        </fieldset>
      ))}
      <Button ref={addButton} variant="outline" type="button" onClick={onAdd}>
        <PlusIcon aria-hidden strokeWidth={1.5} />
        {addLabel}
      </Button>
      {items.length === 0 && error && <FieldError>{error}</FieldError>}
    </div>
  );
}
