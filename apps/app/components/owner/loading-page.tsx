import { cn } from "cn";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { frame } from "./page";

/** The placeholder for every owner route. Each route folder has a loading.tsx that points here. */
export function LoadingPage({ narrow }: { narrow?: boolean }) {
  const t = useTranslations("shared.common");
  return (
    <main role="status" className={cn(frame, "grid gap-6 py-6 md:py-8", narrow && "max-w-2xl md:py-12")}>
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-9 w-52" />
      <div className={cn("grid gap-6", !narrow && "lg:grid-cols-3 lg:gap-8 lg:*:h-72")}>
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-28 rounded-3xl" />
      </div>
    </main>
  );
}
