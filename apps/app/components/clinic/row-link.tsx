import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";

/** One row of a ruled list that opens another screen. */
export function RowLink({
  href,
  title,
  about,
  children,
}: {
  href: string;
  title: string;
  about: string;
  children?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-4 rounded-sm px-2 py-3 transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-sm wrap-break-word text-muted-foreground">{about}</span>
      </span>
      {children}
      <ChevronRightIcon aria-hidden strokeWidth={1.5} className="size-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}
