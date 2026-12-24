import { getFormatter, getTranslations } from "next-intl/server";
import { Meter } from "@/components/admin/meter";
import { AdminPage } from "@/components/admin/page";
import { Columns } from "@/components/shared/columns";
import { LinkRow, List } from "@/components/shared/list";
import { Money } from "@/components/shared/money";
import { Panel } from "@/components/shared/panel";
import { Section } from "@/components/shared/section";
import { Tile, Tiles } from "@/components/shared/tile";
import { cronState, LIMITS } from "@/lib/admin/logic";
import { adminTitle, getAdmin, getOverview, getSystem } from "@/lib/admin/queries";
import { CRON_JOBS } from "@/lib/admin/types";

export const generateMetadata = () => adminTitle("overview");

export default async function Overview() {
  const { now } = await getAdmin();
  const [t, f, o, system] = await Promise.all([getTranslations("admin.overview"), getFormatter(), getOverview(), getSystem()]);
  const { usage } = o;
  const jobs = CRON_JOBS.filter((job) => cronState(job, system.cron[job], now) !== "ok").length;
  const failures = [["webhooks", system.webhooks.length], ["jobs", jobs], ["ai", system.ai.length]] as const;

  return (
    <AdminPage title={t("title")}>
      <Tiles>
        <Tile label={t("active_clinics")} value={f.number(o.active_clinics)} />
        <Tile label={t("monthly_owners")} value={f.number(o.monthly_owners)} note={t("last_30_days")} />
        <Tile label={t("visits_week")} value={f.number(o.visits_week)} />
        <Tile label={t("ai_cost_month")} value={<Money cents={usage.ai_cost_cents} currency="USD" />} note={t("ai_calls", { count: usage.ai_calls })} />
      </Tiles>
      <Columns className="gap-8">
        <Section title={t("limits")}>
          <Panel className="grid gap-6">
            <Meter label={t("video")} used={usage.video_minutes} limit={LIMITS.video_minutes} />
            <Meter label={t("emails_day")} used={usage.emails_today} limit={LIMITS.emails_day} />
            <Meter label={t("emails_month")} used={usage.emails_month} limit={LIMITS.emails_month} />
          </Panel>
        </Section>
        <Section title={t("failures")}>
          <List>
            {failures.map(([key, count]) => (
              <li key={key}>
                <LinkRow href="/admin/system">
                  <span className="flex justify-between gap-3"><span>{t(key)}</span><span className="tabular-nums">{count ? t("to_fix", { count }) : t("all_good")}</span></span>
                </LinkRow>
              </li>
            ))}
          </List>
        </Section>
      </Columns>
    </AdminPage>
  );
}
