"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "cn";
import { Building2, Flag, Gauge, KeyRound, Mail, Scale, ServerCog } from "lucide-react";
import { catchError } from "next/error";
import { useTranslations } from "next-intl";
import { Wordmark } from "@/components/shared/mark";
import { SignOut } from "@/components/shared/sign-out";

const items = [
  { key: "overview", href: "/admin", icon: Gauge },
  { key: "clinics", href: "/admin/clinics", icon: Building2 },
  { key: "rules", href: "/admin/rules", icon: Scale },
  { key: "red_flags", href: "/admin/red-flags", icon: Flag },
  { key: "templates", href: "/admin/templates", icon: Mail },
  { key: "system", href: "/admin/system", icon: ServerCog },
  { key: "break_glass", href: "/admin/break-glass", icon: KeyRound },
] as const;

export function AdminNav({ name }: { name?: string }) {
  const t = useTranslations("admin.nav");
  const common = useTranslations("shared.common");
  const path = usePathname();
  const menu = useRef<HTMLUListElement>(null);
  // On a phone the menu scrolls sideways, so bring the current page into view.
  useEffect(() => {
    menu.current?.querySelector("[aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [path]);
  return (
    <div className="flex flex-col bg-inverse text-inverse-foreground lg:sticky lg:top-0 lg:h-svh">
      <div className="flex items-center justify-between gap-3 px-4 pt-3 lg:px-6 lg:pt-6 lg:pb-4">
        <Link href="/admin" className="flex min-h-11 items-center gap-3 outline-inverse-foreground">
          <Wordmark name={common("brand")} />
          <span className="text-sm text-inverse-foreground/80">{t("area")}</span>
        </Link>
        <div className="lg:hidden"><SignOut variant="inverse" className="text-sm" /></div>
      </div>
      <nav aria-label={t("label")} className="overflow-x-auto lg:flex-1 lg:overflow-y-auto">
        <ul ref={menu} className="flex w-max gap-1 px-2 py-2 lg:grid lg:w-auto lg:px-3">
          {items.map(({ key, href, icon: Icon }) => {
            const current = href === "/admin" ? path === href : path.startsWith(href);
            return (
              <li key={key} className="relative shrink-0">
                <Link
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className={cn("flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-inverse-foreground/80 outline-inverse-foreground hover:bg-inverse-foreground/10 hover:text-inverse-foreground active:bg-inverse-foreground/10", current && "bg-highlight font-semibold text-highlight-foreground hover:bg-highlight hover:text-highlight-foreground active:bg-highlight")}
                >
                  <Icon aria-hidden className="size-5" strokeWidth={1.5} />
                  {t(key)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="hidden gap-3 border-t border-inverse-foreground/20 px-6 py-4 lg:grid">
        {name && <p className="text-sm text-inverse-foreground/80">{t("signed_in", { name })}</p>}
        <SignOut variant="inverse" className="w-full text-sm" />
      </div>
    </div>
  );
}

/** If the admin's name cannot be loaded, the menu still works without it. */
export const MenuBoundary = catchError<{ children: ReactNode }>(() => <AdminNav />);
