import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";

/** The placeholder for every admin route. Each route folder has a loading.tsx that points here. */
export function LoadingPage() {
  const t = useTranslations("shared.common");
  return (
    <main role="status" className="grid w-full max-w-[120rem] gap-8 px-4 py-6 md:px-8 md:py-8">
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-9 w-48" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-28 rounded-3xl" />
      </div>
      <Skeleton className="h-72 rounded-3xl" />
    </main>
  );
}
