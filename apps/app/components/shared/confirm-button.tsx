"use client";

import { useState, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import type { Result } from "@/lib/result";
import { ActionError } from "./problem";
import { useRun } from "./use-run";

/** Asks before doing something that is hard to undo. */
export function ConfirmButton({ label, title, body, confirm, action, onDone, variant = "outline", className }: { label: ReactNode; title: string; body: ReactNode; confirm: string; action: () => Promise<Result>; onDone?: () => void; variant?: "outline" | "ghost" | "inverse" | "destructive"; className?: string }) {
  const t = useTranslations("shared.common");
  const [open, setOpen] = useState(false);
  const { run, pending, error } = useRun();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant={variant} className={className}>{variant === "destructive" && <TriangleAlert aria-hidden strokeWidth={1.5} />}{label}</Button></DialogTrigger>
      <DialogContent title={title} description={body}>
        <ActionError error={error} />
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{t("go_back")}</Button>
          <Button variant="destructive" disabled={pending} onClick={() => run(action, () => { setOpen(false); onDone?.(); })}>
            <TriangleAlert aria-hidden strokeWidth={1.5} />
            {pending ? t("working") : confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
