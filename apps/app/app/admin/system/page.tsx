import { getFormatter, getTranslations } from "next-intl/server";
import { Meter } from "@/components/admin/meter";
import { AdminPage } from "@/components/admin/page";
import { Empty } from "@/components/shared/empty";
import { Panel } from "@/components/shared/panel";
import { Section } from "@/components/shared/section";
import { Table, Td } from "@/components/shared/table";
import { When } from "@/components/shared/time";
import { Status } from "@/components/shared/status";
import { cronState, LIMITS } from "@/lib/admin/logic";
import { CRON_JOBS } from "@/lib/admin/types";
import { adminTitle, getAdmin, getSystem } from "@/lib/admin/queries";

export const generateMetadata = () => adminTitle("system");

export default async function System() {
  const { now, timezone: tz } = await getAdmin();
  const [t, f, { cron, webhooks, ai, usage }] = await Promise.all([getTranslations("admin.system"), getFormatter(), getSystem()]);
  const seconds = (ms: number) => t("seconds", { count: f.number(ms / 1000, { maximumFractionDigits: 1 }) });
  return (
    <AdminPage title={t("title")}>
      <Section title={t("jobs")}>
        <Table label={t("jobs")} head={[{ text: t("job") }, { text: t("state") }, { text: t("last_run") }, { text: t("took"), hide: true, right: true }]}>
          {CRON_JOBS.map((job) => {
            const run = cron[job];
            return (
            <tr key={job}>
              <Td><span className="font-medium">{t(`job_${job}`)}</span><span className="block text-muted-foreground">{t(`every_${job}`)}</span></Td>
              <Td className="min-w-44"><Status value={cronState(job, run, now)} />{run?.error && <span className="mt-2 block text-muted-foreground">{run.error}</span>}</Td>
              <Td className="whitespace-nowrap">{run ? f.relativeTime(new Date(run.last_run_at), new Date(now)) : t("never")}</Td>
              <Td hide right>{run && seconds(run.duration_ms)}</Td>
            </tr>
            );
          })}
        </Table>
        <p className="text-sm text-muted-foreground">{t("jobs_note")}</p>
      </Section>

      <Section title={t("webhooks")}>
        {webhooks.length ? (
          <Table label={t("webhooks")} head={[{ text: t("event") }, { text: t("problem") }, { text: t("received"), hide: true }]}>
            {webhooks.map((w) => (
              <tr key={w.id}>
                <Td><span className="font-medium">{t(`from_${w.provider}`)}</span><span className="block break-all text-muted-foreground">{w.type}</span></Td>
                <Td className="min-w-40">{w.error}<span className="block font-mono text-xs break-all text-muted-foreground">{w.event_id}</span><span className="block text-muted-foreground md:hidden"><When at={w.received_at} tz={tz} as="stamp" /></span></Td>
                <Td hide className="whitespace-nowrap"><When at={w.received_at} tz={tz} as="stamp" /></Td>
              </tr>
            ))}
          </Table>
        ) : <Empty title={t("no_webhooks")} />}
      </Section>

      <Section title={t("ai")}>
        {ai.length ? (
          <Table label={t("ai")} head={[{ text: t("task") }, { text: t("problem") }, { text: t("when"), hide: true }, { text: t("model"), hide: true }]}>
            {ai.map((a) => (
              <tr key={a.id}>
                <Td className="font-medium">{t(`task_${a.task}`)}</Td>
                <Td className="min-w-40">{a.error}<span className="block text-muted-foreground">{seconds(a.latency_ms)}, {t("tokens", { count: a.tokens })}</span><span className="block text-muted-foreground md:hidden"><When at={a.at} tz={tz} as="stamp" /></span></Td>
                <Td hide className="whitespace-nowrap"><When at={a.at} tz={tz} as="stamp" /></Td>
                <Td hide>{a.model}<span className="block text-muted-foreground">{a.prompt_version}</span></Td>
              </tr>
            ))}
          </Table>
        ) : <Empty title={t("no_ai")} />}
        <p className="text-sm text-muted-foreground">{t("ai_note")}</p>
      </Section>

      <Section title={t("limits")}>
        <Panel className="grid gap-4 md:grid-cols-3">
          <Meter label={t("video")} used={usage.video_minutes} limit={LIMITS.video_minutes} />
          <Meter label={t("emails_day")} used={usage.emails_today} limit={LIMITS.emails_day} />
          <Meter label={t("emails_month")} used={usage.emails_month} limit={LIMITS.emails_month} />
        </Panel>
      </Section>
    </AdminPage>
  );
}
