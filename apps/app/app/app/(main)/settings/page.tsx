import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ClinicSearch } from "@/components/owner/clinic-search";
import { Page } from "@/components/owner/page";
import { Column, Columns } from "@/components/shared/columns";
import { Disclosure } from "@/components/shared/disclosure";
import { List, ListRow } from "@/components/shared/list";
import { Panel } from "@/components/shared/panel";
import { Section } from "@/components/shared/section";
import { When } from "@/components/shared/time";
import { DeleteAccount, DownloadData, GoogleSwitch, NotifyTable, ProfileForm, RevokeConsent, ShareRecords, SignOutEverywhere, TwoFactorSwitch, UnlinkClinic } from "@/components/owner/settings";
import { Status } from "@/components/shared/status";
import { isUpcoming } from "@repo/core/owner/logic";
import { getClinicInvites, getLinkedClinics, getOwner, getPets, getSettings, getVisits } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.settings"))("title") };
}

export default async function Settings() {
  const { profile, role, now } = await getOwner();
  const [t, settings, clinics, invites, pets, visits] = await Promise.all([getTranslations("owner.settings"), getSettings(), getLinkedClinics(), getClinicInvites(), getPets(), getVisits()]);
  // Built here because the browser's own list can differ. The saved zone is always in it.
  const timezones = [...new Set([profile.timezone, ...Intl.supportedValuesOf("timeZone")])].sort();
  const tz = profile.timezone;
  const sharing = new Set(settings.consents.filter((c) => c.kind === "records_share" && !c.revoked_at).map((c) => c.clinic_id));
  return (
    <Page title={t("title")} back={{ href: "/app/more", label: t("back") }}>
      <Columns three>
        <Column>
          <Section title={t("profile")}><Panel><ProfileForm profile={profile} pendingEmail={settings.pending_email} timezones={timezones} /></Panel></Section>
        </Column>
        <Column>
          <Section title={t("clinics")}>
            {clinics.length > 0 && (
              <List>
                {clinics.map((c) => (
                  <ListRow key={c.id}>
                    <div><p className="font-medium">{c.name}</p><p className="text-sm text-muted-foreground">{c.city}. {t(sharing.has(c.id) ? "sharing" : "not_sharing")}</p></div>
                    <div className="flex flex-wrap gap-2">
                      {!sharing.has(c.id) && <ShareRecords id={c.id} name={c.name} />}
                      <UnlinkClinic id={c.id} name={c.name} pets={pets.filter((p) => p.clinic_id === c.id && !p.deceased_at).map((p) => p.name)} moveTo={clinics.length === 2 ? clinics.find((x) => x !== c)?.name : undefined} />
                    </div>
                  </ListRow>
                ))}
              </List>
            )}
            <Disclosure label={t("add_clinic")} className="border-b" open={!clinics.length || invites.length > 0}>
              <div className="pb-4"><ClinicSearch invites={invites} tz={tz} /></div>
            </Disclosure>
          </Section>

          <Section title={t("notify")}><NotifyTable initial={settings.notify} /></Section>
        </Column>
        <Column>
          <Section title={t("security")}>
            <List>
              <li className="py-4"><TwoFactorSwitch on={settings.two_factor} /></li>
              <li className="py-4"><GoogleSwitch on={settings.google_linked} /></li>
            </List>
            <h3 className="mt-2 font-medium">{t("sessions")}</h3>
            <List>
              {settings.sessions.map((s) => (
                <li key={s.id} className="py-4">
                  <p className="font-medium">{s.device}{s.current && <span className="font-normal text-muted-foreground"> ({t("this_device")})</span>}</p>
                  <p className="text-sm text-muted-foreground"><When at={s.last_active} tz={tz} as="stamp" /></p>
                </li>
              ))}
            </List>
            <SignOutEverywhere />
          </Section>

          <Section title={t("consents")}>
            <List>
              {settings.consents.map((c) => (
                <ListRow key={c.id}>
                  <div>
                    <p className="font-medium">{t(c.kind)}{c.clinic_name && `: ${c.clinic_name}`}</p>
                    <p className="text-sm text-muted-foreground">{t.rich(c.revoked_at ? "revoked_on" : "given_on", { date: () => <When key="d" at={c.revoked_at ?? c.granted_at} tz={tz} />, version: c.text_version })}</p>
                  </div>
                  {c.revoked_at ? <Status value="revoked" /> : c.kind === "records_share" && <RevokeConsent id={c.id} />}
                </ListRow>
              ))}
            </List>
          </Section>

          <Section title={t("your_data")}>
            <Panel className="grid justify-items-start gap-4">
              <DownloadData />
              <DeleteAccount coOwner={role === "co_owner"} visits={visits.filter((v) => isUpcoming(v, now) && v.status !== "pending_payment")} tz={tz} />
            </Panel>
          </Section>
        </Column>
      </Columns>
    </Page>
  );
}
