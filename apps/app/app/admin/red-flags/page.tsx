import { getFormatter, getTranslations } from "next-intl/server";
import { AdminPage } from "@/components/admin/page";
import { Columns } from "@/components/shared/columns";
import { Banner } from "@/components/shared/banner";
import { Disclosure } from "@/components/shared/disclosure";
import { List } from "@/components/shared/list";
import { PillLink, PillNav } from "@/components/shared/pill-nav";
import { Section } from "@/components/shared/section";
import { When } from "@/components/shared/time";
import { RedFlagEditor } from "@/components/admin/red-flag-editor";
import { Fresh } from "@/components/shared/fresh";
import { Stamp } from "@/components/shared/stamp";
import { Status } from "@/components/shared/status";
import { adminTitle, getAdmin, getRedFlagLists } from "@/lib/admin/queries";

export const generateMetadata = () => adminTitle("flags");

export default async function RedFlags({ searchParams }: PageProps<"/admin/red-flags">) {
  const { timezone: tz } = await getAdmin();
  const [{ species }, t, f, lists] = await Promise.all([searchParams, getTranslations("admin.flags"), getFormatter(), getRedFlagLists()]);
  const list = lists.find((l) => l.species === species) ?? lists[0];
  if (!list) return <AdminPage title={t("title")} intro={t("nothing_live")} />;
  const [live, ...older] = list.versions;
  const everyone = list.species === "all";

  return (
    <AdminPage title={t("title")} intro={t("intro")}>
      <PillNav label={t("lists")}>
        {lists.map((l) => (
          <PillLink key={l.species} href={`/admin/red-flags?species=${l.species}`} current={l === list}>
            {t(`species_${l.species}`)}
            {l.draft ? <span className="text-xs text-warning-foreground">{t("draft_mark")}</span> : !l.versions[0]?.items.length && <span className="text-xs text-muted-foreground">{t("empty_mark")}</span>}
          </PillLink>
        ))}
      </PillNav>
      {!live && (list.draft || everyone) && <Banner tone="danger">{t(everyone ? "never_signed_all" : "never_signed")}</Banner>}
      <Columns className="gap-8">
        <Section title={t("editing")}>
          <Fresh on={`${list.species}-${live?.version ?? 0}`}><RedFlagEditor list={list} name={t(`species_${list.species}`)} /></Fresh>
        </Section>
        <Section title={t("live")} action={live && <Status value="published" />}>
          {live ? (
            <>
              {live.items.length ? <List>{live.items.map((i) => <li key={i} className="py-4">{i}</li>)}</List> : <p>{t("no_extra")}</p>}
              <div className="flex flex-wrap items-center gap-4">
                <Stamp text={t("stamp", { date: f.dateTime(new Date(live.published_at), { day: "numeric", month: "short", year: "numeric", timeZone: tz }) })} />
                <p className="flex-1 basis-40 text-sm text-muted-foreground">{t.rich("signed", { version: live.version, vet: live.reviewed_by, date: () => <When key="d" at={live.published_at} tz={tz} /> })}</p>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground">{t("nothing_live")}</p>
          )}
          {older.length > 0 && (
            <Disclosure label={t("older", { count: older.length })}>
              <ol className="divide-y border-y text-sm">
                {older.map((v) => (
                  <li key={v.version} className="py-3">
                    <p className="text-muted-foreground">{t.rich("signed", { version: v.version, vet: v.reviewed_by, date: () => <When key="d" at={v.published_at} tz={tz} /> })}</p>
                    {v.items.length ? <ul className="mt-1 list-disc pl-6">{v.items.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="mt-1">{t("no_extra")}</p>}
                  </li>
                ))}
              </ol>
            </Disclosure>
          )}
        </Section>
      </Columns>
    </AdminPage>
  );
}
