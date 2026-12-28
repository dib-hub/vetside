import { getFormatter, getTranslations } from "next-intl/server";
import { DemoNote } from "@/components/shared/auth/demo-note";
import { StatusBadge, SUBSCRIPTION_TONE } from "@/components/shared/status-badge";
import { getDemoPlan, getSubscription } from "@/lib/auth/session";
import { getClinic } from "@/lib/clinic/data";
import { dateInZone, daysBetween } from "@/lib/clinic/dates";
import { DemoPlanSwitch } from "./demo-plan-switch";
import { PlanChoice } from "./plan-choice";
import { PortalButton } from "./portal-button";

export async function BillingSection() {
  const [subscription, demoPlan, clinic, t, format] = await Promise.all([
    getSubscription(),
    getDemoPlan(),
    getClinic(),
    getTranslations(),
    getFormatter(),
  ]);
  const { plan, status, trialEndsOn, currentPeriodEnd, pastDueSince } = subscription;
  const locations = clinic.locations.map(({ name }) => name);
  const day = (date: string) => format.dateTime(new Date(date), { dateStyle: "long", timeZone: "UTC" });
  const daysLeft = daysBetween(dateInZone(clinic.now, clinic.timezone), trialEndsOn);

  return (
    <div className="flex flex-col gap-12">
      <section
        aria-labelledby="plan-title"
        className="flex flex-col gap-6 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-6"
      >
        <div className="flex flex-col gap-2">
          <h2 id="plan-title" className="text-sm font-medium text-muted-foreground">
            {t("billing.summary.title")}
          </h2>
          <p className="flex flex-wrap items-center gap-3">
            <span className="font-display text-[1.75rem] leading-9">{t(`billing.plans.${plan}`)}</span>
            <StatusBadge tone={SUBSCRIPTION_TONE[status]}>{t(`status.subscription.${status}`)}</StatusBadge>
          </p>
          {status === "trialing" && (
            <p className="font-medium">{t("billing.summary.trialLeft", { days: daysLeft })}</p>
          )}
          <p className="max-w-prose">
            {status === "trialing" && t("billing.summary.trialEnds", { date: day(trialEndsOn) })}
            {status === "active" && t("billing.summary.renews", { date: day(currentPeriodEnd) })}
            {status === "canceled" && t("billing.summary.canceled", { date: day(currentPeriodEnd) })}
            {pastDueSince && t("billing.summary.pastDue", { date: day(pastDueSince) })}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("billing.summary.perLocation", { count: locations.length, names: format.list(locations) })}
          </p>
        </div>
        <PortalButton />
      </section>

      <PlanChoice plan={plan} locationCount={locations.length} canChange={!pastDueSince} isTrial={status === "trialing"} />

      <DemoNote>
        <DemoPlanSwitch current={demoPlan} />
      </DemoNote>
    </div>
  );
}
