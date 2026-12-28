import { LockIcon } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import { type Capability, mayOpen } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import type messages from "@/messages/en-US.json";
import { ReadOnlyProvider } from "./read-only";

export type ScreenName = keyof typeof messages.console.screens;

/** Wrap every console page's content in this. Without the capability the children never render, so their data is never sent. */
export async function StaffOnly({
  capability,
  screen,
  children,
}: {
  capability: Capability;
  screen: ScreenName;
  children: React.ReactNode;
}) {
  const staff = await getStaff();
  if (!mayOpen(staff.role, capability)) return <NoAccess screen={screen} />;
  return <ReadOnlyProvider isReadOnly={staff.isReadOnly}>{children}</ReadOnlyProvider>;
}

export async function NoAccess({ screen }: { screen: ScreenName }) {
  const [staff, t] = await Promise.all([getStaff(), getTranslations()]);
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
