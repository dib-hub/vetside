import { useFormatter, useTranslations } from "next-intl";
import type { Medicine, Plan } from "@/lib/clinic/data";

export function MedicineList({ medicines }: { medicines: Medicine[] }) {
  const t = useTranslations("visit.plan");
  return (
    <ul className="flex flex-col gap-3">
      {medicines.map(({ id, name, dose, frequency, durationDays, refills }) => (
        <li key={id} className="wrap-break-word tabular-nums">
          <span className="block font-medium">{name}</span>
          <span className="block">{t("doseLine", { dose, frequency })}</span>
          <span className="block text-muted-foreground">{t("supplyLine", { days: durationDays, refills })}</span>
        </li>
      ))}
    </ul>
  );
}

/** A plan for those who may not change it, or after the owner got it. */
export function PlanView({ plan }: { plan: Plan | null }) {
  const t = useTranslations("visit.plan");
  const format = useFormatter();
  if (!plan) return <p className="text-sm text-muted-foreground">{t("none")}</p>;
  const { medicines, nextCheckOn, watchFor } = plan;
  return (
    <dl className="divide-y divide-border border-y border-border text-sm">
      <div className="flex flex-col gap-1 py-3">
        <dt className="text-muted-foreground">{t("medicines")}</dt>
        <dd>{medicines.length > 0 ? <MedicineList medicines={medicines} /> : t("noMedicines")}</dd>
      </div>
      {nextCheckOn && (
        <div className="flex flex-col gap-1 py-3">
          <dt className="text-muted-foreground">{t("nextCheckOn")}</dt>
          <dd>{format.dateTime(new Date(nextCheckOn), { dateStyle: "long", timeZone: "UTC" })}</dd>
        </div>
      )}
      {watchFor.length > 0 && (
        <div className="flex flex-col gap-1 py-3">
          <dt className="text-muted-foreground">{t("watchFor")}</dt>
          {watchFor.map((item) => (
            <dd key={item} className="wrap-break-word">
              {item}
            </dd>
          ))}
        </div>
      )}
    </dl>
  );
}
