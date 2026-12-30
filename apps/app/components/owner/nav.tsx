"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "cn";
import { Bell, CalendarDays, House, Menu, PawPrint, Stethoscope } from "lucide-react";
import { useTranslations } from "next-intl";
import { Wordmark } from "@/components/shared/mark";
import { SignOut } from "@/components/shared/sign-out";
import { frame } from "./page";

const tabs = [
  { key: "home", href: "/app", icon: House, match: /^\/app$/ },
  { key: "pets", href: "/app/pets", icon: PawPrint, match: /^\/app\/pets/ },
  { key: "check", href: "/app/check", icon: Stethoscope, match: /^\/app\/check/ },
  { key: "visits", href: "/app/visits", icon: CalendarDays, match: /^\/app\/(visits|book|estimates)/ },
  { key: "more", href: "/app/more", icon: Menu, match: /^\/app\/(more|reminders|messages|notifications|payments|share|household|settings)/ },
] as const;

export function Nav({ unread, sitter }: { unread: number; sitter: boolean }) {
  const t = useTranslations("owner.nav");
  const common = useTranslations("shared.common");
  const path = usePathname();
  const router = useRouter();
  return (
    // No blur or transform on this header: either one would trap the phone menu bar inside it.
    <header className="sticky top-0 z-30 bg-background pt-[env(safe-area-inset-top)]">
      <div className={cn(frame, "flex h-16 items-center gap-12 md:h-20")}>
        <Link href="/app" className="inline-flex min-h-11 items-center text-primary hover:text-primary-hover active:text-primary-hover"><Wordmark name={common("brand")} /></Link>
        {!sitter && (
          <nav aria-label={t("label")} className="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)] md:static md:rounded-2xl md:border-0 md:bg-muted md:p-1">
            <ul className="mx-auto flex max-w-md items-center justify-between px-2 md:max-w-none md:gap-1 md:px-0">
              {tabs.map(({ key, href, icon: Icon, match }) => {
                const current = match.test(path);
                return (
                  <li key={key} className={key === "check" ? "max-md:px-1" : "max-md:flex-1"}>
                    <Link
                      href={href}
                      // A link to the page you are on keeps its state, so a check that went wrong could never be left.
                      onNavigate={key === "check" && path === href ? (e) => { e.preventDefault(); router.replace(`${href}?again=${Date.now()}`); } : undefined}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "flex items-center font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring active:text-foreground max-md:text-xs md:min-h-11 md:min-w-11 md:justify-center md:rounded-lg md:px-4 md:transition-colors md:duration-150 md:hover:bg-card",
                        key === "check"
                          ? "max-md:min-h-12 max-md:rounded-xl max-md:bg-secondary max-md:px-3 max-md:text-sm max-md:font-semibold max-md:text-secondary-foreground max-md:hover:text-secondary-foreground max-md:hover:underline"
                          : "max-md:min-h-16 max-md:flex-col max-md:justify-center max-md:gap-1",
                        current && "font-semibold text-foreground md:bg-primary md:text-primary-foreground md:hover:bg-primary md:hover:text-primary-foreground",
                      )}
                    >
                      {key !== "check" && <Icon aria-hidden className={cn("size-6 md:hidden", current && "text-primary")} strokeWidth={1.5} />}
                      {key === "check" ? <><span className="max-md:hidden">{t("check")}</span><span className="md:hidden">{t("check_long")}</span></> : t(key)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
        <div className="ml-auto flex items-center gap-2">
          {!sitter && (
            <Link href="/app/notifications" className="relative grid size-12 place-items-center rounded-lg hover:bg-muted active:bg-muted">
              <Bell aria-hidden className="size-6" strokeWidth={1.5} />
              <span className="sr-only">{t("notifications", { count: unread })}</span>
              {unread > 0 && <span aria-hidden className="absolute top-1 right-0 grid h-5 min-w-5 place-items-center rounded-full bg-highlight px-1 ring-1 ring-highlight-foreground text-xs font-semibold text-highlight-foreground">{t("badge", { count: Math.min(unread, 10) })}</span>}
            </Link>
          )}
          <SignOut variant="ghost" className="-mr-4" />
        </div>
      </div>
    </header>
  );
}
