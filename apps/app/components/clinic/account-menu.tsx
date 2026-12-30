"use client";

import { ChevronsUpDownIcon, LockIcon, LogOutIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { leave } from "@/components/shared/auth/leave";
import { lockConsole } from "@/lib/actions/auth/sign-in";
import { switchDemoRole } from "@/lib/actions/clinic/switch-demo-role";
import { LAST_ACTIVITY_KEY } from "@/lib/auth/idle";
import { ROLES, type Role } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";

export function AccountMenu({ name, role, className }: { name: string; role: Role; className?: string }) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-busy={isPending}
        className={cn(
          "flex min-h-11 items-center justify-between gap-3 rounded-md px-3 py-1.5 text-left text-sm transition-colors duration-150 ease-out outline-none focus-visible:ring-2 aria-busy:opacity-60",
          className,
        )}
      >
        <span className="min-w-0">
          <span className="sr-only">{t("console.account.label")}</span>
          <span className="block truncate font-medium">{name}</span>
          <span className="block truncate text-xs">{t(`roles.${role}`)}</span>
        </span>
        <ChevronsUpDownIcon aria-hidden strokeWidth={1.5} className="size-4 shrink-0" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t("console.account.previewAs")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={role}
          onValueChange={(next) => startTransition(() => switchDemoRole(next))}
        >
          {ROLES.map((option) => (
            <DropdownMenuRadioItem key={option} value={option}>
              {t(`roles.${option}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => startTransition(() => lockConsole())}>
          <LockIcon aria-hidden strokeWidth={1.5} className="absolute left-3 size-4" />
          {t("console.account.lock")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            localStorage.removeItem(LAST_ACTIVITY_KEY);
            startTransition(() => leave());
          }}
        >
          <LogOutIcon aria-hidden strokeWidth={1.5} className="absolute left-3 size-4" />
          {t("console.account.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
