import Link from "next/link";
import { cn } from "cn";
import { getFormatter, getTranslations } from "next-intl/server";
import { AdminPage } from "@/components/admin/page";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { Status } from "@/components/shared/status";
import { Table, Td } from "@/components/shared/table";
import { textLink } from "@/components/shared/text-link";
import { billingState } from "@/lib/admin/logic";
import { adminTitle, getAdmin, getClinics } from "@/lib/admin/queries";

export const generateMetadata = () => adminTitle("clinics");

export default async function Clinics() {
  const { now } = await getAdmin();
  const [t, f, clinics] = await Promise.all([getTranslations("admin.clinics"), getFormatter(), getClinics()]);
  return (
    <AdminPage title={t("title")}>
      {clinics.length ? (
        <Table label={t("title")} head={[{ text: t("name") }, { text: t("status") }, { text: t("plan"), hide: true }, { text: t("subscription") }, { text: t("stripe"), hide: true }, { text: t("visits"), hide: true, right: true }]}>
          {clinics.map((c) => (
            <tr key={c.id} className="hover:bg-muted">
              <Td className="min-w-40"><Link href={`/admin/clinics/${c.id}`} className={cn(textLink, "-mt-2.5")}>{c.name}</Link><span className="block text-muted-foreground">{c.city}, {c.subdivision ?? c.country}</span></Td>
              <Td><Status value={c.status} /></Td>
              <Td hide>{t(`plan_${c.plan}`)}</Td>
              <Td><Status value={billingState(c.subscription, now)} /></Td>
              <Td hide><Status value={c.stripe.status} /></Td>
              <Td hide right>{f.number(c.usage.video_visits + c.usage.clinic_visits)}</Td>
            </tr>
          ))}
        </Table>
      ) : <Empty title={t("none")} action={<LinkButton href="/admin/rules">{t("check_rules")}</LinkButton>}>{t("none_body")}</Empty>}
    </AdminPage>
  );
}
