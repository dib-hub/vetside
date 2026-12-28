import { CalendarPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { LinkButton } from "@/components/shared/link-button";
import type { Clinic, Visit } from "@/lib/owner/types";
import { icsFile } from "@repo/core/owner/logic";

/** Downloads the visit for a calendar. After a move, the new file replaces the old entry. */
export function AddToCalendar({ visit, pet, clinic, now }: { visit: Pick<Visit, "id" | "service_name" | "mode" | "starts_at" | "ends_at">; pet: string; clinic: Clinic; now: number }) {
  const t = useTranslations("owner.book");
  const ics = icsFile({ id: visit.id, title: t("summary", { service: visit.service_name, pet }), location: visit.mode === "video" ? t("video_place") : `${clinic.name}, ${clinic.city}`, starts_at: visit.starts_at, ends_at: visit.ends_at }, now);
  return <LinkButton variant="outline" prefetch={false} href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`} download="visit.ics"><CalendarPlus aria-hidden strokeWidth={1.5} />{t("add_to_calendar")}</LinkButton>;
}
