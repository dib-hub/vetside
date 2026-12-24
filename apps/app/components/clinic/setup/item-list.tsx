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
  /** Left out when nothing may be added. */
  onAdd?: () => void;
  onRemove: (index: number) => void;
  children: (index: number) => React.ReactNode;
}) {
  const addButton = useRef<HTMLButtonElement>(null);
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
            <RemoveButton
              item={title(index + 1)}
              label={removeLabel(index + 1)}
              addButton={addButton}
              onRemove={() => onRemove(index)}
            />
          </div>
          {children(index)}
        </fieldset>
      ))}
      {onAdd && (
        <Button ref={addButton} variant="outline" type="button" onClick={onAdd}>
          <PlusIcon aria-hidden strokeWidth={1.5} />
          {addLabel}
        </Button>
      )}
      {items.length === 0 && error && <FieldError>{error}</FieldError>}
    </div>
  );
}

/** Removes one item of a list after asking. The focus then goes to the button that adds one. */
export function RemoveButton({
  item,
  label,
  addButton,
  onRemove,
}: {
  item: string;
  label: string;
  addButton: React.RefObject<HTMLButtonElement | null>;
  onRemove: () => void;
}) {
  const t = useTranslations("common");
  const wasRemoved = useRef(false);
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="icon" type="button" aria-label={label}>
          <Trash2Icon aria-hidden strokeWidth={1.5} />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent
        title={t("confirmRemove.title", { item })}
        body={t("confirmRemove.body")}
        cancelLabel={t("confirmRemove.cancel")}
        confirm={
          <Button
            variant="destructive"
            onClick={() => {
              wasRemoved.current = true;
              onRemove();
            }}
          >
            <Trash2Icon aria-hidden strokeWidth={1.5} />
            {t("remove")}
          </Button>
        }
        onCloseAutoFocus={(event) => {
          // The button that opened this is gone with the item.
          if (!wasRemoved.current) return;
          event.preventDefault();
          addButton.current?.focus();
        }}
      />
    </AlertDialog>
  );
}
