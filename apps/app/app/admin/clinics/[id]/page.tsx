import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { Fragment, type ReactNode } from "react";
import { ClinicStatusButton } from "@/components/admin/clinics";
import { AdminPage } from "@/components/admin/page";
import { Banner } from "@/components/shared/banner";
import { Columns } from "@/components/shared/columns";
import { LinkButton } from "@/components/shared/link-button";
import { Panel } from "@/components/shared/panel";
import { Section } from "@/components/shared/section";
import { When } from "@/components/shared/time";
import { Status } from "@/components/shared/status";
import { billingState, readOnlyFrom } from "@/lib/admin/logic";
import { getAdmin, getClinic } from "@/lib/admin/queries";

export async function generateMetadata({ params }: PageProps<"/admin/clinics/[id]">): Promise<Metadata> {
  await getAdmin(); // the clinic's name must not reach anyone without the role
  return { title: (await getClinic((await params).id))?.name ?? (await getTranslations("shared.common"))("not_found_title") };
}

export default async function ClinicPage({ params }: PageProps<"/admin/clinics/[id]">) {
  const { now, timezone: tz } = await getAdmin();
  const [clinic, t, common, f] = await Promise.all([getClinic((await params).id), getTranslations("admin.clinics"), getTranslations("shared.common"), getFormatter()]);
  if (!clinic) return <AdminPage title={common("not_found_title")} intro={common("not_found_body")} back={{ href: "/admin/clinics", label: t("title") }} />;
  const { subscription: sub, stripe, usage } = clinic;
  const billing = billingState(sub, now);
  const row = (label: string, value: ReactNode) => (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3"><dt className="text-muted-foreground">{label}</dt><dd className="text-right font-medium tabular-nums">{value}</dd></div>
  );
  const figures = ["video_visits", "clinic_visits", "video_minutes", "emails", "ai_calls"] as const;

  return (
    <AdminPage title={clinic.name} back={{ href: "/admin/clinics", label: t("title") }} intro={`${clinic.city}, ${clinic.subdivision ?? clinic.country}`} action={<div className="flex items-center gap-3"><Status value={clinic.status} /><ClinicStatusButton clinic={clinic} /></div>}>
      {clinic.paused_reason && <Banner tone="warning">{t("paused_note", { reason: clinic.paused_reason })}</Banner>}
      {sub.past_due_since && billing === "past_due" && <Banner tone="warning">{t.rich("past_due_note", { date: () => <strong key="d" className="font-semibold"><When at={readOnlyFrom(sub.past_due_since ?? "")} tz={tz} /></strong> })}</Banner>}
      {sub.past_due_since && billing === "read_only" && <Banner tone="danger">{t.rich("read_only_note", { date: () => <strong key="d" className="font-semibold"><When at={readOnlyFrom(sub.past_due_since ?? "")} tz={tz} /></strong> })}</Banner>}
      {stripe.needs && <Banner tone="warning">{t("stripe_needs", { item: stripe.needs })}</Banner>}

      <Columns className="gap-8">
        <Section title={t("billing")}>
          <dl className="divide-y border-y">
            {row(t("plan"), t("plan_locations", { plan: t(`plan_${clinic.plan}`), count: clinic.locations }))}
            {row(t("subscription"), <Status value={billing} />)}
            {sub.status === "trialing" && sub.trial_end && row(t("trial_end"), <When at={sub.trial_end} tz={tz} />)}
            {sub.current_period_end && row(t(sub.status === "past_due" ? "payment_was_due" : "next_payment"), <When at={sub.current_period_end} tz={tz} />)}
            {row(t("stripe"), <Status value={stripe.status} />)}
          </dl>
        </Section>
        <Section title={t("usage")}>
          <dl className="divide-y border-y">{figures.map((x) => <Fragment key={x}>{row(t(`use_${x}`), f.number(usage[x]))}</Fragment>)}</dl>
        </Section>
      </Columns>

      <Panel className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose">{t("no_clinical")}</p>
        <LinkButton variant="outline" href={`/admin/break-glass?clinic=${clinic.id}`}>{t("open_break_glass")}</LinkButton>
      </Panel>
    </AdminPage>
  );
}
