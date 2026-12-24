import { getTranslations } from "next-intl/server";
import { BreakGlassForm } from "@/components/admin/break-glass";
import { AdminPage } from "@/components/admin/page";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { Section } from "@/components/shared/section";
import { Table, Td } from "@/components/shared/table";
import { When } from "@/components/shared/time";
import { Status } from "@/components/shared/status";
import { Fresh } from "@/components/shared/fresh";
import { isOpen } from "@/lib/admin/logic";
import { adminTitle, getAdmin, getBreakGlass, getClinics, getOpenSession } from "@/lib/admin/queries";

export const generateMetadata = () => adminTitle("glass");

export default async function BreakGlassPage({ searchParams }: PageProps<"/admin/break-glass">) {
  const { now, timezone: tz } = await getAdmin();
  const [{ clinic }, t, log, clinics, { session }] = await Promise.all([searchParams, getTranslations("admin.glass"), getBreakGlass(), getClinics(), getOpenSession()]);
  return (
    <AdminPage title={t("title")} intro={t("intro")}>
      {session ? (
        <p>{t("already_open", { clinic: session.clinic_name })}</p>
      ) : clinics.length ? (
        <Fresh on={String(clinic)}><BreakGlassForm clinics={clinics.map(({ id, name }) => ({ id, name }))} initial={clinics.find((c) => c.id === clinic)?.id ?? ""} /></Fresh>
      ) : (
        <Empty title={t("no_clinics")} action={<LinkButton href="/admin">{t("see_overview")}</LinkButton>} />
      )}
      <Section title={t("log")}>
        {log.length ? (
          <Table label={t("log")} head={[{ text: t("who") }, { text: t("reason") }, { text: t("started"), hide: true }, { text: t("state") }]}>
            {log.map((b) => (
              <tr key={b.id}>
                <Td><span className="font-medium">{b.admin_name}</span><span className="block text-muted-foreground">{b.clinic_name}</span><span className="block text-muted-foreground md:hidden"><When at={b.started_at} tz={tz} as="stamp" /></span></Td>
                <Td className="min-w-48 break-words">{b.reason}</Td>
                <Td hide className="whitespace-nowrap"><When at={b.started_at} tz={tz} as="stamp" /></Td>
                <Td><Status value={isOpen(b, now) ? "open_now" : "timed_out"} /></Td>
              </tr>
            ))}
          </Table>
        ) : <Empty title={t("no_log")}>{t("no_log_body")}</Empty>}
      </Section>
    </AdminPage>
  );
}
