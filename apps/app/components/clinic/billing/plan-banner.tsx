import { TriangleAlertIcon } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { can } from "@/lib/auth/roles";
import { getStaff, getSubscription } from "@/lib/auth/session";
import { readOnlyFrom } from "@/lib/clinic/subscription";

/** Says on every console screen that a payment is open, and what happens next. */
export async function PlanBanner() {
  const [subscription, viewer, t, format] = await Promise.all([
    getSubscription(),
    getStaff(),
    getTranslations("billing.banner"),
    getFormatter(),
  ]);
  const { status, pastDueSince } = subscription;
  const from = readOnlyFrom(subscription);
  if (!from || (status === "canceled" && !viewer.isReadOnly)) return null;

  const day = (date: string) => format.dateTime(new Date(date), { dateStyle: "long", timeZone: "UTC" });
  return (
    <section
      aria-label={t("label")}
      className="flex flex-wrap items-center gap-x-4 border-b border-destructive bg-card px-4 py-1 text-sm text-card-foreground md:px-6"
    >
      <p className="flex items-start gap-2 py-2">
        <TriangleAlertIcon aria-hidden strokeWidth={1.5} className="mt-0.5 size-4 shrink-0 text-destructive" />
        {pastDueSince
          ? t(viewer.isReadOnly ? "readOnly" : "pastDue", { since: day(pastDueSince), date: day(from) })
          : t("canceled", { date: day(from) })}
      </p>
      {can(viewer, "billing.manage") ? (
        <Link
          href="/clinic/settings/billing"
          className="-mx-2 inline-flex min-h-11 items-center rounded-sm px-2 font-medium text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
        >
          {t("toBilling")}
        </Link>
      ) : (
        <p className="py-2">{t("askAdmin")}</p>
      )}
    </section>
  );
}
