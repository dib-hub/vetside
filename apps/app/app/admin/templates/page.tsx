import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AdminPage } from "@/components/admin/page";
import { PillLink, PillNav } from "@/components/shared/pill-nav";
import { Section } from "@/components/shared/section";
import { Table, Td } from "@/components/shared/table";
import { textLink } from "@/components/shared/text-link";
import { Status } from "@/components/shared/status";
import { TemplateEditor } from "@/components/admin/template-editor";
import { adminTitle, getAdmin, getTemplates } from "@/lib/admin/queries";
import { TEMPLATE_KINDS, TEMPLATES } from "@/lib/admin/types";
import { LOCALES } from "@repo/core";

export const generateMetadata = () => adminTitle("templates");

export default async function Templates({ searchParams }: PageProps<"/admin/templates">) {
  const { timezone: tz } = await getAdmin();
  const [q, t, saved] = await Promise.all([searchParams, getTranslations("admin.templates"), getTemplates()]);
  const kind = TEMPLATE_KINDS.find((k) => k === q.kind);
  const find = (k: string, l: string) => saved.find((x) => x.kind === k && x.locale === l) ?? null;

  if (kind) {
    const locale = LOCALES.find((l) => l === q.language) ?? "en-US";
    return (
      <AdminPage title={t(`kind_${kind}`)} intro={t(`to_${TEMPLATES[kind].to}`)} back={{ href: "/admin/templates", label: t("title") }}>
        <PillNav label={t("languages")}>
          {LOCALES.map((l) => (
            <PillLink key={l} href={`/admin/templates?kind=${kind}&language=${l}`} current={l === locale}>
              {t(`language_${l}`)}{!find(kind, l) && <span className="text-xs text-warning-foreground">{t("missing_mark")}</span>}
            </PillLink>
          ))}
        </PillNav>
        <TemplateEditor key={`${kind}-${locale}`} kind={kind} locale={locale} saved={find(kind, locale)} tz={tz} />
      </AdminPage>
    );
  }

  return (
    <AdminPage title={t("title")} intro={t("intro")}>
      {(["owner", "clinic"] as const).map((to) => (
        <Section key={to} title={t(`to_${to}`)}>
          <Table label={t(`to_${to}`)} head={[{ text: t("email") }, ...LOCALES.map((l) => ({ text: t(`language_${l}`), hide: l === "en-GB" || l === "en-CA" }))]}>
            {TEMPLATE_KINDS.filter((k) => TEMPLATES[k].to === to).map((k) => (
              <tr key={k} className="hover:bg-muted">
                <Td><Link href={`/admin/templates?kind=${k}`} className={textLink}>{t(`kind_${k}`)}</Link></Td>
                {LOCALES.map((l) => <Td key={l} hide={l === "en-GB" || l === "en-CA"}><Status value={find(k, l) ? "written" : "not_written"} /></Td>)}
              </tr>
            ))}
          </Table>
        </Section>
      ))}
    </AdminPage>
  );
}
