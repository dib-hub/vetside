import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { InviteMember, RemoveMember } from "@/components/owner/household";
import { Page } from "@/components/owner/page";
import { Columns } from "@/components/shared/columns";
import { List, ListRow } from "@/components/shared/list";
import { Section } from "@/components/shared/section";
import { When } from "@/components/shared/time";
import { Status } from "@/components/shared/status";
import { getMembers, getOwner } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.household"))("title") };
}

export default async function Household() {
  const { now, profile, household_name } = await getOwner();
  const [t, members] = await Promise.all([getTranslations("owner.household"), getMembers()]);
  return (
    <Page title={household_name || t("title")} back={{ href: "/app/more", label: t("back") }}>
      <Columns>
        <Section title={t("members")}>
          <List>
            {members.map((m) => (
              <ListRow key={m.id}>
                <div className="min-w-0">
                  <p className="truncate font-medium">{m.name}{m.is_you && <span className="font-normal text-muted-foreground"> ({t("you")})</span>}</p>
                  <p className="text-sm text-muted-foreground">
                    {t(`role_${m.role}`)}
                    {m.expires_at && <>, {t.rich("until", { date: () => <When key="d" at={m.expires_at ?? ""} tz={profile.timezone} /> })}</>}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {m.pending && <Status value="pending" />}
                  {m.expires_at && Date.parse(m.expires_at) < now && <Status value="expired" />}
                  {m.role !== "owner" && !m.is_you && <RemoveMember id={m.id} name={m.name} />}
                </div>
              </ListRow>
            ))}
          </List>
        </Section>
        <Section title={t("invite")}><InviteMember /></Section>
      </Columns>
    </Page>
  );
}
