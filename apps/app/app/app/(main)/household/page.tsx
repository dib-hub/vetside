import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { EditMember, InviteMember, RemoveMember, ResendInvite } from "@/components/owner/household";
import { EditHouseholdName } from "@/components/owner/household-name";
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
    <Page title={household_name || t("title")} back={{ href: "/app/more", label: t("back") }} action={<EditHouseholdName name={household_name} />}>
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
                    {m.invited_at && <span className="block">{t.rich("invited_on", { date: () => <When key="d" at={m.invited_at ?? ""} tz={profile.timezone} /> })}</span>}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {m.pending && <Status value="pending" />}
                  {m.expires_at && Date.parse(m.expires_at) < now && <Status value="expired" />}
                  {m.role !== "owner" && !m.is_you && (
                    <>
                      <EditMember member={m} tz={profile.timezone} />
                      {m.pending && <ResendInvite id={m.id} name={m.name} />}
                      <RemoveMember id={m.id} name={m.name} pending={m.pending} />
                    </>
                  )}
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
