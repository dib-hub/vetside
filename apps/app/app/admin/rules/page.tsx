import Link from "next/link";
import { LICENSED_BY_REGION, ruleAt } from "@repo/core/rules/engine";
import { RULE_KEYS } from "@repo/core/rules/keys";
import { getLocale, getTranslations } from "next-intl/server";
import { AdminPage } from "@/components/admin/page";
import { Banner } from "@/components/shared/banner";
import { LinkButton } from "@/components/shared/link-button";
import { PillLink, PillNav } from "@/components/shared/pill-nav";
import { Table, Td } from "@/components/shared/table";
import { textLink } from "@/components/shared/text-link";
import { AddRegion } from "@/components/admin/region-picker";
import { RegionRules } from "@/components/admin/region-rules";
import { RuleTestBench } from "@/components/admin/rule-test-bench";
import { Fresh } from "@/components/shared/fresh";
import { Status } from "@/components/shared/status";
import { regionCode, ruleState, toRegion, waitingRule } from "@/lib/admin/logic";
import { adminTitle, getAdmin, getRules, today } from "@/lib/admin/queries";
import { regionName } from "@/lib/admin/region-name";
import { region as regionSchema } from "@/lib/admin/schemas";

export const generateMetadata = () => adminTitle("rules");

export default async function Rules({ searchParams }: PageProps<"/admin/rules">) {
  const admin = await getAdmin();
  const [q, t, locale, rules] = await Promise.all([searchParams, getTranslations("admin.rules"), getLocale(), getRules()]);
  const day = today(admin);
  const view = q.view === "test" ? "test" : "regions";
  const code = typeof q.region === "string" && regionSchema.safeParse(toRegion(q.region)).success ? q.region : null;
  // A visit happens in one state, so a whole country that licenses by state cannot be tested.
  const testable = (c: string) => !LICENSED_BY_REGION.includes(c);

  if (code && view === "regions")
    return (
      <AdminPage title={regionName(code, locale)} intro={t("region_intro")} back={{ href: "/admin/rules", label: t("title") }} action={testable(code) && <LinkButton variant="outline" href={`/admin/rules?view=test&region=${code}`}>{t("test_region")}</LinkButton>}>
        <RegionRules key={code} rules={rules} region={toRegion(code)} today={day} />
      </AdminPage>
    );

  const codes = [...new Set(rules.map(regionCode))].sort((a, b) => regionName(a, locale).localeCompare(regionName(b, locale)));
  const rows = codes.map((c) => {
    const region = toRegion(c);
    const own = RULE_KEYS.map((k) => ruleAt(rules, region, k, day)).filter((r) => r !== null);
    const states = own.map((r) => ruleState(r, day));
    return {
      code: c, set: own.length, waiting: RULE_KEYS.filter((k) => waitingRule(rules, region, k, day)).length, no_source: own.some((r) => !r.source_url),
      worst: (["stale", "current"] as const).find((s) => states.includes(s)) ?? ("missing" as const),
    };
  });
  const tab = (name: "regions" | "test", href: string) => <PillLink href={href} current={view === name}>{t(`tab_${name}`)}</PillLink>;

  return (
    <AdminPage title={t("title")} intro={t("intro")}>
      <PillNav label={t("views")}>{tab("regions", "/admin/rules")}{tab("test", "/admin/rules?view=test")}</PillNav>
      {view === "test" ? (
        <Fresh on={code ?? ""}><RuleTestBench initialRegion={code && testable(code) ? code : "US-CA"} today={day} /></Fresh>
      ) : (
        <>
          <Banner>{t("strict_note")}</Banner>
          <Table label={t("tab_regions")} head={[{ text: t("region") }, { text: t("rules_set"), right: true }, { text: t("waiting"), hide: true, right: true }, { text: t("checked") }, { text: t("sources"), hide: true }]}>
            {rows.map((r) => (
              <tr key={r.code} className="hover:bg-muted">
                <Td><Link href={`/admin/rules?region=${r.code}`} className={textLink}>{regionName(r.code, locale)}</Link></Td>
                <Td right>{t("set_of", { set: r.set, total: RULE_KEYS.length })}</Td>
                <Td hide right>{r.waiting || ""}</Td>
                <Td><Status value={r.worst} /></Td>
                <Td hide>{r.no_source ? <Status value="no_source" /> : r.set > 0 && t("all_sourced")}</Td>
              </tr>
            ))}
          </Table>
          <AddRegion />
        </>
      )}
    </AdminPage>
  );
}
