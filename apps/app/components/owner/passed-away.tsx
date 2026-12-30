"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { deathDayProblem } from "@repo/core/owner/logic";
import { markPassedAway, undoPassedAway } from "@/lib/actions/owner";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { aria, Field } from "@/components/shared/field";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";
import { Button } from "@/components/shared/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Pet } from "@/lib/owner/types";

type Props = { pet: Pick<Pet, "id" | "name" | "dob">; today: string };

export function PassedAway({ pet, today, booked, unpaid }: Props & { booked: number; unpaid: number }) {
  const t = useTranslations("owner.pets");
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="destructive" className="justify-self-start"><TriangleAlert aria-hidden strokeWidth={1.5} />{t("passed_away", { name: pet.name })}</Button></DialogTrigger>
      <DialogContent title={t("passed_away_title", { name: pet.name })} description={t("passed_away_body")}>
        {booked > 0 && <p>{t("passed_away_visits", { count: booked })}</p>}
        {unpaid > 0 && <p>{t("passed_away_holds", { count: unpaid })}</p>}
        <DayForm pet={pet} today={today} initial={today} confirm={t("passed_away_confirm")} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

/** On the memorial: correct the date, or take it back. */
export function MemorialActions({ pet, today, day }: Props & { day: string }) {
  const t = useTranslations("owner.pets");
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-2">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild><Button variant="inverse">{t("memorial_change")}</Button></DialogTrigger>
        <DialogContent title={t("memorial_change")}>
          <DayForm pet={pet} today={today} initial={day} confirm={t("save_changes")} onClose={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
      <ConfirmButton
        variant="inverse"
        label={t("memorial_undo")}
        title={t("memorial_undo_title", { name: pet.name })}
        body={t("memorial_undo_body")}
        confirm={t("memorial_undo_confirm")}
        action={() => undoPassedAway(pet.id)}
      />
    </div>
  );
}

function DayForm({ pet, today, initial, confirm, onClose }: Props & { initial: string; confirm: string; onClose: () => void }) {
  const t = useTranslations("owner.pets");
  const common = useTranslations("shared.common");
  const [day, setDay] = useState(initial);
  const { run, pending, error } = useRun();
  const problem = deathDayProblem(day, pet.dob, today) ?? undefined;
  return (
    <>
      <Field id="passed-day" label={t("passed_away_date")} error={problem}>
        <Input {...aria("passed-day", problem)} type="date" value={day} min={pet.dob ?? undefined} max={today} onChange={(e) => setDay(e.target.value)} className="max-w-52" />
      </Field>
      <ActionError error={error} />
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>{common("go_back")}</Button>
        <Button disabled={pending || Boolean(problem)} onClick={() => run(() => markPassedAway(pet.id, day), onClose, t("saved"))}>{pending ? t("saving") : confirm}</Button>
      </DialogFooter>
    </>
  );
}
