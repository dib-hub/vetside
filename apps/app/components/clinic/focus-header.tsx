import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Brand } from "@/components/shared/brand";

/** The top of a screen without the sidebar: the brand, one way out and the demo notice. */
export async function FocusHeader({ href, label }: { href: string; label: string }) {
  const t = await getTranslations("console");
  return (
    <header>
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-6 bg-inverse px-4 py-2 text-inverse-foreground md:px-6">
        <Brand />
        <Link
          href={href}
          className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium outline-none hover:bg-inverse-foreground/10 focus-visible:ring-2 focus-visible:ring-highlight active:bg-inverse-foreground/15"
        >
          {label}
        </Link>
      </div>
      <p className="border-b border-border bg-muted px-4 py-2 text-xs text-foreground md:px-6">{t("demoNotice")}</p>
    </header>
  );
}
