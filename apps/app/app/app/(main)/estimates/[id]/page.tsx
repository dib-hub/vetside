import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ClinicClosed } from "@/components/owner/clinic-closed";
import { EstimateActions } from "@/components/owner/estimate-actions";
import { Page } from "@/components/owner/page";
import { Column, Columns } from "@/components/shared/columns";
import { Money } from "@/components/shared/money";
import { Panel } from "@/components/shared/panel";
import { textLink } from "@/components/shared/text-link";
import { When } from "@/components/shared/time";
import { MessageClinic } from "@/components/owner/message-clinic";
import { Status } from "@/components/shared/status";
import { getEstimate, getOwner } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.estimate"))("title") };
}

export default async function EstimatePage({ params }: PageProps<"/app/estimates/[id]">) {
  const { profile } = await getOwner();
  const [found, t] = await Promise.all([getEstimate((await params).id), getTranslations("owner.estimate")]);
  if (!found) notFound();
  const { estimate: e, pet_name, pet_died, clinic, deposit } = found;
  const open = e.status === "sent" && !pet_died;
  return (
    <Page title={t("for_pet", { name: pet_name })} intro={<>{clinic.name}, <When at={e.created_at} tz={profile.timezone} /></>} back={{ href: "/app/visits", label: t("back") }} action={(open || e.status !== "sent") && <Status value={e.status} />}>
      <Columns>
        <Column>
          <Panel>
            <dl className="grid gap-3">
              {e.items.map((i) => <div key={i.label} className="flex justify-between gap-4"><dt>{i.label}</dt><dd><Money cents={i.amount_cents} currency={e.currency} /></dd></div>)}
              <div className="flex justify-between gap-4 border-t pt-3 font-display text-xl"><dt>{t("total")}</dt><dd><Money cents={e.total_cents} currency={e.currency} /></dd></div>
              <div className="flex justify-between gap-4 text-muted-foreground"><dt>{t(e.status === "sent" ? "deposit" : "deposit_label")}</dt><dd><Money cents={e.deposit_cents} currency={e.currency} /></dd></div>
            </dl>
          </Panel>
          {open && e.payment_plan_links.length > 0 && (
            <p>{e.payment_plan_links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className={textLink}>{l.label}</a>)}</p>
          )}
        </Column>
        <Column>
          {open && clinic.status !== "active" && <ClinicClosed clinic={clinic} />}
          {open ? <EstimateActions estimate={e} canPay={clinic.status === "active"} /> : (
            <Panel role="status" className="grid justify-items-start gap-3">
              {deposit && <p className="flex flex-wrap items-center gap-x-3 font-medium"><span>{t.rich("deposit_paid", { amount: () => <Money key="m" cents={deposit.amount_cents} currency={deposit.currency} /> })}</span><Status value="paid" /></p>}
              <p>{e.status === "sent" ? t("pet_died_body", { name: pet_name, clinic: clinic.name }) : t(`${e.status}_body`, { clinic: clinic.name })}</p>
              {e.declined_reason && <p className="text-muted-foreground">{t("your_reason", { reason: t(`reason_${e.declined_reason}`) })}</p>}
              {deposit?.receipt_url && <a href={deposit.receipt_url} target="_blank" rel="noreferrer" className={textLink}>{t("receipt")}</a>}
            </Panel>
          )}
          <div className="grid gap-3 sm:justify-items-start"><MessageClinic petId={e.pet_id} clinicId={clinic.id} topic={t("topic", { item: e.items[0].label })} estimateId={e.id} label={t("talk")} /></div>
        </Column>
      </Columns>
    </Page>
  );
}
