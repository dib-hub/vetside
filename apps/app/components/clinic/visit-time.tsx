import { useFormatter, useTranslations } from "next-intl";
import type { Visit } from "@/lib/clinic/data";
import { cn } from "@/lib/utils";

/** Writes when a visit starts. A video visit always says in which zone. */
export function useStartTime() {
  const format = useFormatter();
  return ({ startsAt, mode }: Pick<Visit, "startsAt" | "mode">, timeZone: string, hasDay = false, hasYear = false) =>
    format.dateTime(new Date(startsAt), {
      ...(hasDay && { weekday: "short", month: "short", day: "numeric" }),
      ...(hasYear && { year: "numeric" }),
      hour: "numeric",
      minute: "2-digit",
      timeZone,
      timeZoneName: mode === "video" ? "short" : undefined,
    });
}

/** The same moment for an owner who joins by video from another zone. */
export function OwnerTime({ visit, timeZone, className }: { visit: Visit; timeZone: string; className?: string }) {
  const t = useTranslations("today.board");
  const startTime = useStartTime();
  if (visit.mode !== "video" || visit.ownerTimezone === timeZone) return null;
  return (
    <span className={cn("block text-muted-foreground tabular-nums", className)}>
      {t("ownerTime", { time: startTime(visit, visit.ownerTimezone) })}
    </span>
  );
}
