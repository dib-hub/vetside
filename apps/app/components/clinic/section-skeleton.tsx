import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";

/** Stands in for a heading and a form or list while it loads. */
export async function SectionSkeleton() {
  const t = await getTranslations("common");
  return (
    <div className="flex flex-col gap-8">
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <Skeleton className="h-16 w-full max-w-sm" />
      <Skeleton className="h-96 max-w-4xl" />
    </div>
  );
}
