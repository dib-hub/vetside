import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";

/** A page heading, with a way back when the page is one level down. */
export function ScreenHeader({
  title,
  about,
  back,
}: {
  title: string;
  about?: string;
  back?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-col items-start gap-1">
      {back && (
        <Link
          href={back.href}
          className="-mx-2 inline-flex min-h-11 items-center gap-2 rounded-sm px-2 text-sm font-medium text-primary outline-none hover:text-primary-hover hover:underline focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
        >
          <ArrowLeftIcon aria-hidden strokeWidth={1.5} className="size-4" />
          {back.label}
        </Link>
      )}
      <h1 className="font-display text-[1.75rem] leading-9 text-balance wrap-anywhere">{title}</h1>
      {about && <p className="max-w-prose text-muted-foreground">{about}</p>}
    </header>
  );
}
