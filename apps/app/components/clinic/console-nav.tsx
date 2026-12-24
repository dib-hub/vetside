"use client";

import {
  BellRingIcon,
  CalendarDaysIcon,
  ChartColumnIcon,
  ClipboardListIcon,
  HeartPulseIcon,
  LayoutDashboardIcon,
  type LucideIcon,
  MessageSquareIcon,
  PhoneCallIcon,
  SettingsIcon,
  ShareIcon,
  ShieldCheckIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ScreenKey } from "@/lib/clinic/screens";
import { cn } from "@/lib/utils";

const ICONS: Record<ScreenKey, LucideIcon> = {
  today: LayoutDashboardIcon,
  calendar: CalendarDaysIcon,
  intake: ClipboardListIcon,
  patients: HeartPulseIcon,
  vcpr: ShieldCheckIcon,
  "follow-ups": PhoneCallIcon,
  referrals: ShareIcon,
  reminders: BellRingIcon,
  messages: MessageSquareIcon,
  reports: ChartColumnIcon,
  settings: SettingsIcon,
};

export type NavScreen = { key: ScreenKey; href: string };

export function ConsoleNav({ screens, onNavigate }: { screens: NavScreen[]; onNavigate?: () => void }) {
  const t = useTranslations("console");
  const pathname = usePathname();

  return (
    <nav aria-label={t("navigation")}>
      <ul className="flex flex-col gap-1">
        {screens.map(({ key, href }) => {
          const Icon = ICONS[key];
          const isCurrent = href === "/clinic" ? pathname === href : pathname.startsWith(href);
          return (
            <li key={key}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(
                  "relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-highlight",
                  isCurrent
                    ? "bg-primary font-medium text-primary-foreground before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-highlight"
                    : "hover:bg-inverse-foreground/10 active:bg-inverse-foreground/15",
                )}
              >
                <Icon aria-hidden strokeWidth={1.5} className="size-5 shrink-0" />
                {t(`screens.${key}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
