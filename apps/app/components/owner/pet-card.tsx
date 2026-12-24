import Link from "next/link";
import { PetPicture } from "@/components/shared/pet-picture";
import { Status } from "@/components/shared/status";
import type { PetSummary } from "@/lib/owner/queries";
import { PetFacts } from "./pet-facts";

/** A pet as a portrait. The whole card opens its page. */
export function PetCard({ pet, now }: { pet: PetSummary; now: number }) {
  return (
    <Link href={`/app/pets/${pet.id}`} className="group block rounded-2xl transition-transform duration-200 ease-out hover:-translate-y-0.5">
      <PetPicture big pet={pet} className="aspect-square w-full" />
      <span className="mt-4 block font-display text-[1.75rem] leading-9 wrap-anywhere decoration-1 underline-offset-6 group-hover:underline">{pet.name}</span>
      <span className="mb-1 block text-muted-foreground"><PetFacts pet={pet} now={now} /></span>
      {!pet.deceased_at && <Status value={pet.status} />}
    </Link>
  );
}
