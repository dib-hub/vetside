"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";
import { ChoiceField, SelectField, TextField } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import type { TimeOff, Visit } from "@/lib/clinic/data";
import { addDays, momentInZone } from "@/lib/clinic/dates";
import { overlaps, takesTime } from "@/lib/clinic/schedule";
import { blockTimeSchema } from "@/lib/clinic/setup-schemas";
import type { Option } from "../filter";
import { useFields } from "../setup/setup-form";

/** Keeps a vet free of new visits for a few hours or days. */
export function BlockTimeForm({
  vets,
  vetId,
  date,
  visits,
  timeZone,
  onSave,
}: {
  /** The vets this person may block time for. */
  vets: Option[];
  vetId: string;
  date: string;
  visits: Visit[];
  timeZone: string;
  onSave: (block: TimeOff) => void;
}) {
  const t = useTranslations("calendar.block");
  const tCommon = useTranslations("common");
  const form = useForm({
    resolver: zodResolver(blockTimeSchema),
    defaultValues: { vetId, firstDay: date, lastDay: date, isAllDay: true, from: "12:00", to: "13:00", reason: "" },
  });
  const field = useFields(form);
  const values = useWatch({ control: form.control });

  // Checked while typing, so the visits in the way show before the time is blocked.
  const draft = blockTimeSchema.safeParse(values);
  const block = draft.success ? toBlock(draft.data) : null;
  const inTheWay = block
    ? visits.filter(
        (visit) => visit.vetId === block.vetId && takesTime(visit) && visit.status !== "completed" && overlaps(visit, block),
      ).length
    : 0;

  function toBlock({ firstDay, lastDay, isAllDay, from, to, ...rest }: ReturnType<typeof blockTimeSchema.parse>) {
    return {
      ...rest,
      startsAt: momentInZone(firstDay, isAllDay ? "00:00" : from, timeZone),
      endsAt: isAllDay ? momentInZone(addDays(lastDay, 1), "00:00", timeZone) : momentInZone(lastDay, to, timeZone),
    };
  }

  return (
    <form
      noValidate
      method="post"
      onSubmit={form.handleSubmit((data) => onSave({ id: crypto.randomUUID(), ...toBlock(data) }))}
      className="flex flex-col gap-6"
    >
      {vets.length > 1 && (
        <SelectField label={t("vet")} {...field("vetId")}>
          <option value="">{tCommon("choose")}</option>
          {vets.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
      )}
      <div className="grid items-start gap-6 sm:grid-cols-2">
        <TextField label={t("firstDay")} type="date" {...field("firstDay", { deps: "lastDay" })} />
        <TextField label={t("lastDay")} type="date" {...field("lastDay", { deps: "to" })} />
      </div>
      <ChoiceField type="checkbox" label={t("allDay")} defaultChecked {...form.register("isAllDay", { deps: "to" })} />
      {!values.isAllDay && (
        <div className="grid items-start gap-6 sm:grid-cols-2">
          <TextField label={t("from")} type="time" {...field("from", { deps: "to" })} />
          <TextField label={t("to")} type="time" {...field("to")} />
        </div>
      )}
      <TextField label={t("reason")} hint={t("reasonHint")} isOptional maxLength={200} {...field("reason")} />
      <div className="flex flex-col items-start gap-4 border-t border-border pt-6">
        <p role="status" className="text-sm">
          {inTheWay > 0 && t("inTheWay", { count: inTheWay })}
        </p>
        <Button type="submit">{t("save")}</Button>
      </div>
    </form>
  );
}
