import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";

export async function AuthSkeleton() {
  const t = await getTranslations("auth");
  return (
    <div className="flex flex-col gap-8">
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="h-12" />
      <Skeleton className="h-19" />
      <Skeleton className="h-11" />
    </div>
  );
}
