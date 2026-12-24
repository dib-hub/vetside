import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NotBuilt } from "@/components/clinic/not-built";
import { StaffOnly } from "@/components/clinic/staff-only";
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
    path.length === 3 && path[0] === "visits" && path[2] === "room"
      ? ({ key: "video-room", capability: "visits.run", phase: 6 } as const)
      : SCREENS.filter((screen) => "phase" in screen).find((screen) => screen.href === `/clinic/${path.join("/")}`);
  if (!planned) notFound();

  return (
    <StaffOnly capability={planned.capability} screen={planned.key}>
      <NotBuilt screen={planned.key} phase={planned.phase} />
    </StaffOnly>
  );
}
