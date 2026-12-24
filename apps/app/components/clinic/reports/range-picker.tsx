"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { TextField } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import { type DateRange, parseRange, type Preset, PRESETS } from "@/lib/clinic/reports";

/** Chooses the period. It is kept in the address, so a report can be linked to. */
export function RangePicker({
  range: { from, to },
  preset,
  firstDay,
  today,
  error,
}: {
  range: DateRange;
  /** Null for the reader's own dates. */
  preset: Preset | null;
  firstDay: string;
  today: string;
  error: string;
}) {
  const t = useTranslations("reports.range");
  const router = useRouter();
  const firstField = useRef<HTMLInputElement>(null);
  const lastField = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState({ from, to });
  const [wrongField, setWrongField] = useState<keyof DateRange | null>(null);

  // The fields follow the period, also when a link or the back button changed it.
  const [shown, setShown] = useState({ from, to });
  if (shown.from !== from || shown.to !== to) {
    setShown({ from, to });
    setTyped({ from, to });
    setWrongField(null);
  }

  function show(event: React.FormEvent) {
    event.preventDefault();
    const range = parseRange(typed, firstDay, today);
    if (range) {
      setWrongField(null);
      router.replace(`/clinic/reports?${new URLSearchParams(range)}`, { scroll: false });
      return;
    }
    const isFirstRight = firstDay <= typed.from && typed.from <= today;
    setWrongField(isFirstRight ? "to" : "from");
    (isFirstRight ? lastField : firstField).current?.focus();
  }

  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
      <nav aria-label={t("presets")}>
        <ul className="flex flex-wrap gap-2">
          {PRESETS.map((name) => (
            <li key={name}>
              <Button asChild variant={name === preset ? "default" : "outline"}>
                <Link
                  href={`/clinic/reports?range=${name}`}
                  replace
                  scroll={false}
                  aria-current={name === preset ? "true" : undefined}
                >
                  {t(name)}
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      </nav>
      <form noValidate aria-label={t("own")} onSubmit={show} className="flex flex-wrap items-start gap-3">
        <div className="w-40 max-sm:flex-1">
          <TextField
            ref={firstField}
            label={t("from")}
            type="date"
            name="from"
            value={typed.from}
            min={firstDay}
            max={today}
            error={wrongField === "from" ? error : undefined}
            onChange={({ target }) => setTyped({ ...typed, from: target.value })}
          />
        </div>
        <div className="w-40 max-sm:flex-1">
          <TextField
            ref={lastField}
            label={t("to")}
            type="date"
            name="to"
            value={typed.to}
            min={firstDay}
            max={today}
            error={wrongField === "to" ? error : undefined}
            onChange={({ target }) => setTyped({ ...typed, to: target.value })}
          />
        </div>
        <Button type="submit" variant="outline" className="max-sm:w-full sm:mt-7">
          {t("show")}
        </Button>
      </form>
    </div>
  );
}
