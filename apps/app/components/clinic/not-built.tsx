import { HammerIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { StateMessage } from "@/components/shared/state-message";
import type { ScreenName } from "./staff-only";

export async function NotBuilt({
  screen,
  phase,
  children,
}: {
  screen: ScreenName;
  phase: number;
  children?: React.ReactNode;
}) {
  const t = await getTranslations("console");
  return (
    <StateMessage
      icon={HammerIcon}
      title={t("notBuilt.title", { screen: t(`screens.${screen}`) })}
      body={t("notBuilt.body", { phase })}
    >
      {children}
    </StateMessage>
  );
}
