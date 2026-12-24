import { cn } from "cn";

/** A photo, or the first letter. Decorative: the name is always written next to it. */
export function Avatar({ name, photo, className }: { name: string; photo: string | null; className?: string }) {
  if (photo)
    // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived links should not go through the image cache
    return <img src={photo} alt="" className={cn("size-14 shrink-0 rounded-full object-cover", className)} />;
  return (
    <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-full bg-accent font-display text-xl text-accent-foreground", className)}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
