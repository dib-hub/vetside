import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Page } from "@/components/owner/page";
import { Columns } from "@/components/shared/columns";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { List, ListRow } from "@/components/shared/list";
import { Section } from "@/components/shared/section";
import { When } from "@/components/shared/time";
import { Fresh } from "@/components/shared/fresh";
import { NewShareLink, RevokeLink } from "@/components/owner/share";
import { Status } from "@/components/shared/status";
import { getOwner, getPets, getShareLinks } from "@/lib/owner/queries";
import { SHARE_SCOPES } from "@repo/core/owner/schemas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.share"))("title") };
}

export default async function Share({ searchParams }: PageProps<"/app/share">) {
  const { now, profile } = await getOwner();
  const [q, t, pets, links] = await Promise.all([searchParams, getTranslations("owner.share"), getPets(), getShareLinks()]);
  const living = pets.filter((p) => !p.deceased_at);
  return (
    <Page title={t("title")} intro={t("intro")} back={{ href: "/app/more", label: t("back") }}>
      <Columns>
        {living.length ? (
          <Fresh on={`${q.pet}/${q.scope}`}><NewShareLink pets={living} initialPet={living.find((p) => p.id === q.pet)?.id ?? living[0].id} initialScope={SHARE_SCOPES.find((s) => s === q.scope) ?? "passport"} /></Fresh>
        ) : (
          <Empty title={t("no_pets")} action={<LinkButton href="/app/pets/new">{t("add_pet")}</LinkButton>} />
        )}
        {links.length > 0 && (
          <Section title={t("links")}>
            <List>
              {links.map((l) => {
                const state = l.revoked_at ? "revoked" : Date.parse(l.expires_at) < now ? "expired" : "active";
                return (
                  <ListRow key={l.id}>
                    <div>
                      <p className="font-medium">{t("link_for", { scope: t(`scope_${l.scope}`), pet: l.pet_name })}</p>
                      <p className="text-sm text-muted-foreground">{t("views", { count: l.views })}, {t.rich("until", { date: () => <When key="d" at={l.expires_at} tz={profile.timezone} as="stamp" /> })}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Status value={state} />
                      {state === "active" && <RevokeLink id={l.id} />}
                    </div>
                  </ListRow>
                );
              })}
            </List>
          </Section>
        )}
      </Columns>
    </Page>
  );
}
