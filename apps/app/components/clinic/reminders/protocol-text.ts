import { useFormatter, useTranslations } from "next-intl";
import type { Protocol } from "@/lib/clinic/data";
import { SPECIES } from "@/lib/clinic/setup-schemas";
import type { Option } from "../filter";

/** Says in one line when a protocol goes out and for whom. */
export function useProtocolText(services: Option[]) {
  const t = useTranslations("reminders");
  const format = useFormatter();

  const age = (months: number) =>
    months > 0 && months % 12 === 0 ? t("age.years", { count: months / 12 }) : t("age.months", { count: months });

  function when({ trigger }: Protocol) {
    switch (trigger.kind) {
      case "after_vaccine":
        return t("when.after_vaccine", { count: trigger.days, name: trigger.vaccine });
      case "after_visit":
        return t("when.after_visit", {
          count: trigger.days,
          name: services.find(({ id }) => id === trigger.serviceId)?.name ?? "",
        });
      case "every_days":
        return t("when.every_days", { count: trigger.days });
      case "at_age":
        return t("when.at_age", { age: age(trigger.months) });
    }
  }

  function ages({ minAgeMonths: min, maxAgeMonths: max }: Protocol) {
    if (min !== null && max !== null) return t("age.between", { min: age(min), max: age(max) });
    if (min !== null) return t("age.from", { min: age(min) });
    return max === null ? null : t("age.to", { max: age(max) });
  }

  return (protocol: Protocol) => {
    const species = SPECIES.every((option) => protocol.species.includes(option))
      ? t("allSpecies")
      : format.list(protocol.species.map((option) => t(`species.${option}`)));
    const who = [species, ages(protocol)].filter(Boolean).join(", ");
    return t("summary", { when: when(protocol), who });
  };
}
