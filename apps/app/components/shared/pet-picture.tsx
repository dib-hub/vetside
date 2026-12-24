import { cn } from "cn";
import { Bird, Cat, Dog, PawPrint, Rabbit, Rat, Turtle } from "lucide-react";
import type { PetLook } from "@/lib/owner/queries";

const icons = { dog: Dog, cat: Cat, rabbit: Rabbit, bird: Bird, reptile: Turtle, small_mammal: Rat, other: PawPrint };

/** The pet's photo. Without one: its first letter when big, its kind of animal when small. Decorative: the name is always written next to it. */
export function PetPicture({ pet, big = false, className }: { pet: PetLook; big?: boolean; className?: string }) {
  const Icon = icons[pet.species];
  const box = cn("grid shrink-0 place-items-center overflow-hidden bg-secondary text-primary", big ? "relative rounded-2xl" : "size-10 rounded-xl", className);
  if (pet.photo_path)
    // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived links should not go through the image cache
    return <span aria-hidden className={box}><img src={pet.photo_path} alt="" className={cn("size-full object-cover", big && "absolute inset-0")} /></span>;
  return <span aria-hidden className={box}>{big ? <span className="font-display text-[4rem] leading-18">{pet.name.slice(0, 1).toUpperCase()}</span> : <Icon className="size-6" strokeWidth={1.5} />}</span>;
}
