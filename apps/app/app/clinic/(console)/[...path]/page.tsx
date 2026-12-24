import { HammerIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { StaffOnly } from "@/components/clinic/staff-only";
import { StateMessage } from "@/components/shared/state-message";
import { Skeleton } from "@/components/ui/skeleton";
import { SCREENS } from "@/lib/clinic/screens";

// Stands in for console screens that are planned but not built. A real page.tsx at the same path takes over from it.
export default function PlannedPage({ params }: PageProps<"/clinic/[...path]">) {
  return (
    <Suspense fallback={<Skeleton className="h-48 max-w-prose" />}>
      <PlannedScreen params={params} />
    </Suspense>
  );
}

async function PlannedScreen({ params }: Pick<PageProps<"/clinic/[...path]">, "params">) {
  const { path } = await params;
  const planned =
    path.length === 2 && path[0] === "visits"
      ? ({ key: "visits", capability: "visits.view", phase: 5 } as const)
      : SCREENS.filter((screen) => "phase" in screen).find((screen) => screen.href === `/clinic/${path.join("/")}`);
  if (!planned) notFound();

  const t = await getTranslations("console");
  return (
    <StaffOnly capability={planned.capability} screen={planned.key}>
      <StateMessage
        icon={HammerIcon}
        title={t("notBuilt.title", { screen: t(`screens.${planned.key}`) })}
        body={t("notBuilt.body", { phase: planned.phase })}
      />
    </StaffOnly>
  );
}
