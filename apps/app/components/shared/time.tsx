import type { ReactNode } from "react";
import { useFormatter, useTranslations, type DateTimeFormatOptions } from "next-intl";
import { zonesDiffer } from "@repo/core/owner/logic";

const formats = {
  date: { day: "numeric", month: "short", year: "numeric" },
  time: { hour: "numeric", minute: "2-digit" },
  zoned: { hour: "numeric", minute: "2-digit", timeZoneName: "short" },
  stamp: { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZoneName: "short" },
  full: { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZoneName: "short" },
} as const;

/** A moment in time, shown in the given time zone. */
export function When({ at, tz, as = "date" }: { at: string; tz: string; as?: keyof typeof formats }) {
  const f = useFormatter();
  return <time dateTime={at} className="tabular-nums">{f.dateTime(new Date(at), { ...formats[as], timeZone: tz })}</time>;
}

/** A calendar date with no time, such as a birthday or a vaccine date. */
export const Day = ({ date }: { date: string }) => <When at={date} tz="UTC" />;

/** The first column of a record list, like the date in a ledger. */
export const LedgerDate = ({ children }: { children: ReactNode }) => <span className="font-mono text-sm leading-6 text-muted-foreground">{children}</span>;

/** Always shows the time zone, and the clinic's own time when it differs. */
export function VisitTime({ at, tz, clinicTz }: { at: string; tz: string; clinicTz: string }) {
  return <><When at={at} tz={tz} as="full" /><ClinicTime at={at} tz={tz} clinicTz={clinicTz} /></>;
}

/** The clinic's own time, only when it differs from the owner's. */
export function ClinicTime({ at, tz, clinicTz }: { at: string; tz: string; clinicTz: string }) {
  const t = useTranslations("shared.common");
  return zonesDiffer(at, tz, clinicTz) && <span className="block font-sans text-sm leading-5">{t.rich("clinic_time", { time: () => <When key="t" at={at} tz={clinicTz} as="zoned" /> })}</span>;
}

/** A date as an object: a small word over a large number, and the year when it is not this one. */
export function DateBlock({ at, tz, now }: { at: string; tz: string; now: number }) {
  const f = useFormatter();
  const part = (format: DateTimeFormatOptions) => f.dateTime(new Date(at), { ...format, timeZone: tz });
  const year = part({ year: "numeric" });
  return (
    <time dateTime={at} className="block w-14 shrink-0 text-muted-foreground md:w-18">
      <span className="block leading-6">{part({ month: "short" })} </span>
      <span className="block font-display text-[1.75rem] leading-8 text-foreground lining-nums">{part({ day: "numeric" })}</span>
      {year !== f.dateTime(new Date(now), { year: "numeric", timeZone: tz }) && <span className="block text-sm"> {year}</span>}
    </time>
  );
}
