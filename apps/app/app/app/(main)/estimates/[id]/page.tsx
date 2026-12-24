import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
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
  const { estimate: e, pet_name, clinic } = found;
  return (
    <Page title={t("for_pet", { name: pet_name })} intro={<>{clinic.name}, <When at={e.created_at} tz={profile.timezone} /></>} back={{ href: "/app/visits", label: t("back") }} action={<Status value={e.status} />}>
      <Columns>
        <Column>
          <Panel>
            <dl className="grid gap-3">
              {e.items.map((i) => <div key={i.label} className="flex justify-between gap-4"><dt>{i.label}</dt><dd><Money cents={i.amount_cents} currency={e.currency} /></dd></div>)}
              <div className="flex justify-between gap-4 border-t pt-3 font-display text-xl"><dt>{t("total")}</dt><dd><Money cents={e.total_cents} currency={e.currency} /></dd></div>
              <div className="flex justify-between gap-4 text-muted-foreground"><dt>{t("deposit")}</dt><dd><Money cents={e.deposit_cents} currency={e.currency} /></dd></div>
            </dl>
          </Panel>
          {e.status === "sent" && e.payment_plan_links.length > 0 && (
            <p>{e.payment_plan_links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className={textLink}>{l.label}</a>)}</p>
          )}
        </Column>
        <Column>
          {e.status === "sent" ? <EstimateActions estimate={e} /> : <Panel role="status">{t(`${e.status}_body`, { clinic: clinic.name })}</Panel>}
          <div className="grid gap-3 sm:justify-items-start"><MessageClinic petId={e.pet_id} clinicId={clinic.id} topic={t("topic", { item: e.items[0].label })} label={t("talk")} /></div>
        </Column>
      </Columns>
    </Page>
  );
}
