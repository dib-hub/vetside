import { LockIcon } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import { can, type Capability } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import type { ScreenKey } from "@/lib/clinic/screens";

/** Wrap every console page's content in this. Without the capability the children never render, so their data is never sent. */
export async function StaffOnly({
  capability,
  screen,
  children,
}: {
  capability: Capability;
  screen: ScreenKey | "visits";
  children: React.ReactNode;
}) {
  const staff = await getStaff();
  if (can(staff.role, capability)) return children;

  const t = await getTranslations();
  return (
    <StateMessage
      icon={LockIcon}
      title={t("console.noAccess.title", { screen: t(`console.screens.${screen}`) })}
      body={t("console.noAccess.body", { role: t(`roles.${staff.role}`) })}
    >
      <Button asChild>
        <Link href="/clinic">{t("common.backToToday")}</Link>
      </Button>
    </StateMessage>
  );
}
