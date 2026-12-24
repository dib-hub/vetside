"use client";

import { FlaskConicalIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import { useVisits } from "./schedule-context";

/**
 * For an id the data does not have. A visit booked in this demo exists in this tab only; any other id gets the children.
 * shortcut: remove this when bookings are saved.
 */
export function TabVisit({ children }: { children: React.ReactNode }) {
  const t = useTranslations("visit.onlyHere");
  const { id } = useParams<{ id: string }>();
  const [visits] = useVisits([]);
  const visit = visits.find((item) => item.id === id);
  if (!visit) return children;
  return (
    <StateMessage icon={FlaskConicalIcon} title={t("title", { pet: visit.pet.name })} body={t("body")}>
      <Button asChild>
        <Link href="/clinic/calendar">{t("back")}</Link>
      </Button>
    </StateMessage>
  );
}
