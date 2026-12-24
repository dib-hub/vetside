import { useTranslations } from "next-intl";
import { age } from "@repo/core/owner/logic";
import type { Pet } from "@/lib/owner/types";

export function PetFacts({ pet, now }: { pet: Pet; now: number }) {
  const t = useTranslations("owner.pets");
  const old = pet.dob && !pet.deceased_at ? age(pet.dob, now) : null;
  return [pet.breed ?? t(`species.${pet.species}`), old && t(old.years ? "age_years" : "age_months", old)].filter(Boolean).join(", ");
}
