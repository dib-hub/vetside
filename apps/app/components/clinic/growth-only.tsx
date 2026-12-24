import { SproutIcon } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/roles";
import { getStaff, getSubscription } from "@/lib/auth/session";
import type { GrowthScreen } from "@/lib/clinic/subscription";

/**
 * Wrap the content of a screen that only Growth has, inside StaffOnly. On Starter the children never render,
 * so their data is never sent.
 */
export async function GrowthOnly({
  screen,
  heading,
  children,
}: {
  screen: GrowthScreen;
  /** "h2" when the page already has its own title. */
  heading?: "h2";
  children: React.ReactNode;
}) {
  const [{ plan }, viewer, t] = await Promise.all([getSubscription(), getStaff(), getTranslations("billing.upgrade")]);
  if (plan === "growth") return children;

  const isAdmin = can(viewer, "billing.manage");
  return (
    <StateMessage
      icon={SproutIcon}
      heading={heading}
      title={t(`titles.${screen}`)}
      body={isAdmin ? t(`about.${screen}`) : `${t(`about.${screen}`)} ${t("askAdmin")}`}
    >
      {isAdmin && (
        <Button asChild>
          <Link href="/clinic/settings/billing">{t("action")}</Link>
        </Button>
      )}
    </StateMessage>
  );
}
