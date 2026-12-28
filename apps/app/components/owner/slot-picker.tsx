"use client";

import { useEffect, useState } from "react";
import { dayKey, zonesDiffer } from "@repo/core/owner/logic";
import { useFormatter, useTranslations } from "next-intl";
import { PhoneLink } from "@/components/shared/phone-link";
import { Problem } from "@/components/shared/problem";
import { When } from "@/components/shared/time";
import { Button } from "@/components/shared/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getSlots } from "@/lib/actions/owner";
import type { Clinic, Slot } from "@/lib/owner/types";
import { ClinicClosed } from "./clinic-closed";

const option =
  "relative grid cursor-pointer place-items-center content-center rounded-xl border border-input bg-card px-2 text-center hover:bg-muted active:bg-muted has-checked:border-primary has-checked:bg-accent has-checked:text-accent-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring";

/** The next 14 days of free times, in the owner's time zone. Shows the clinic's time too when it differs. */
export function SlotPicker({ clinic, serviceId, vetId, tz, value, onChange }: { clinic: Clinic; serviceId: string; vetId: string | null; tz: string; value: Slot | null; onChange: (slot: Slot) => void }) {
  const t = useTranslations("owner.book");
  const f = useFormatter();
  const [slots, setSlots] = useState<Slot[] | "error" | "closed" | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    getSlots(clinic.id, serviceId, vetId).then(
      (result) => current && setSlots(result.ok ? result.data : result.error === "clinic_closed" ? "closed" : "error"),
      () => current && setSlots("error"),
    );
    return () => {
      current = false;
    };
  }, [clinic.id, serviceId, vetId, attempt]);

  if (slots === null) return <div role="status" className="grid gap-3"><span className="sr-only">{t("loading_times")}</span><Skeleton className="h-20" /><Skeleton className="h-28" /></div>;
  if (slots === "closed") return <ClinicClosed clinic={clinic} />;
  if (slots === "error")
    return (
      <div role="alert" className="grid justify-items-start gap-2">
        <Problem>{t("times_error")}</Problem>
        <Button variant="outline" onClick={() => { setSlots(null); setAttempt(attempt + 1); }}>{t("try_again")}</Button>
      </div>
    );

  const days = Map.groupBy(slots, (s) => dayKey(s.starts_at, tz));
  const shownDay = day && days.has(day) ? day : [...days.keys()][0];
  const [first] = slots;
  if (!shownDay || !first) return <p>{t.rich("no_times", { number: () => <PhoneLink key="n" number={clinic.phone} /> })}</p>;
  // With "any vet" two vets can be free at the same time: show the time once.
  const times = (days.get(shownDay) ?? []).filter((s, i, all) => all.findIndex((x) => x.starts_at === s.starts_at) === i);
  const twoZones = zonesDiffer(first.starts_at, tz, clinic.timezone);
  const zone = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(new Date(first.starts_at)).find((p) => p.type === "timeZoneName")?.value ?? tz;

  return (
    <div className="@container grid grid-cols-[minmax(0,1fr)] gap-4">
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium">{t("day")}</legend>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1">
          {[...days.keys()].map((d) => (
            <label key={d} className={`${option} min-h-20 min-w-14 shrink-0 @4xl:flex-1`}>
              <input type="radio" name="day" checked={d === shownDay} onChange={() => setDay(d)} className="sr-only" />
              <span className="text-xs">{f.dateTime(new Date(d), { weekday: "short", timeZone: "UTC" })}</span>
              <span className="text-xl font-medium tabular-nums">{f.dateTime(new Date(d), { day: "numeric", timeZone: "UTC" })}</span>
              <span className="text-xs">{f.dateTime(new Date(d), { month: "short", timeZone: "UTC" })}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium">{t("time_in", { zone })}</legend>
        <div className="grid grid-cols-3 gap-2 @md:grid-cols-4 @4xl:grid-cols-8">
          {times.map((s) => (
            <label key={s.starts_at} className={`${option} min-h-11 py-2 font-medium`}>
              <input type="radio" name="time" checked={value?.starts_at === s.starts_at} onChange={() => onChange(s)} className="sr-only" />
              <When at={s.starts_at} tz={tz} as="time" />
              {twoZones && <span className="text-xs font-normal"><When at={s.starts_at} tz={clinic.timezone} as="zoned" /></span>}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
