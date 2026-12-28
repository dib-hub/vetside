import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Laptop, Smartphone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ClinicSearch } from "@/components/owner/clinic-search";
import { Page } from "@/components/owner/page";
import { Disclosure } from "@/components/shared/disclosure";
import { ListRow } from "@/components/shared/list";
import { Panel } from "@/components/shared/panel";
import { When } from "@/components/shared/time";
import { DeleteAccount, DownloadData, GoogleSwitch, NotifyTable, ProfileForm, RevokeConsent, ShareRecords, SignOutEverywhere, TwoFactorSwitch, UnlinkClinic } from "@/components/owner/settings";
import { SettingsMenu } from "@/components/owner/settings-menu";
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
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-12 xl:gap-16">
        <SettingsMenu />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:gap-16">
          <Part id="profile" title={t("profile")} note={t("profile_note")}>
            <Panel><ProfileForm profile={profile} pendingEmail={settings.pending_email} timezones={timezones} /></Panel>
          </Part>

          <Part id="clinics" title={t("clinics")} note={t("clinics_note")}>
            <Panel className="grid gap-2 py-2 md:py-4">
              {clinics.length > 0 && (
                <ul className="divide-y border-b">
                  {clinics.map((c) => (
                    <ListRow key={c.id}>
                      <div><p className="text-lg leading-6 font-semibold">{c.name}</p><p className="text-muted-foreground">{c.city}. {t(sharing.has(c.id) ? "sharing" : "not_sharing")}</p></div>
                      <div className="flex flex-wrap gap-2">
                        {!sharing.has(c.id) && <ShareRecords id={c.id} name={c.name} />}
                        <UnlinkClinic id={c.id} name={c.name} pets={pets.filter((p) => p.clinic_id === c.id && !p.deceased_at).map((p) => p.name)} moveTo={clinics.length === 2 ? clinics.find((x) => x !== c)?.name : undefined} />
                      </div>
                    </ListRow>
                  ))}
                </ul>
              )}
              <Disclosure label={t("add_clinic")} open={!clinics.length || invites.length > 0}>
                <div className="pt-2 pb-4"><ClinicSearch invites={invites} tz={tz} /></div>
              </Disclosure>
            </Panel>
          </Part>

          <Part id="notify" title={t("notify")} note={t("quiet_hours")}><NotifyTable initial={settings.notify} /></Part>

          <Part id="security" title={t("security")} note={t("security_note")}>
            <Panel className="grid gap-x-16 gap-y-8 xl:grid-cols-2">
              <ul className="divide-y">
                <li className="pb-6"><TwoFactorSwitch on={settings.two_factor} /></li>
                <li className="pt-6"><GoogleSwitch on={settings.google_linked} /></li>
              </ul>
              <div className="grid content-start gap-4">
                <h3 className="font-sans text-lg leading-6 font-semibold">{t("sessions")}</h3>
                <ul className="grid gap-4">
                  {settings.sessions.map((s) => (
                    <li key={s.id} className="flex items-center gap-4">
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">{/iPhone|Android/.test(s.device) ? <Smartphone aria-hidden className="size-5" strokeWidth={1.5} /> : <Laptop aria-hidden className="size-5" strokeWidth={1.5} />}</span>
                      <div>
                        <p className="font-medium">{s.device}{s.current && <span className="font-normal text-muted-foreground"> ({t("this_device")})</span>}</p>
                        <p className="text-sm text-muted-foreground"><When at={s.last_active} tz={tz} as="stamp" /></p>
                      </div>
                    </li>
                  ))}
                </ul>
                <SignOutEverywhere />
              </div>
            </Panel>
          </Part>

          <Part id="consents" title={t("consents")} note={t("consents_note")}>
            <Panel className="py-2 md:py-4">
              <ul className="divide-y">
                {settings.consents.map((c) => (
                  <ListRow key={c.id}>
                    <div>
                      <p className="font-medium">{t(c.kind)}{c.clinic_name && `: ${c.clinic_name}`}</p>
                      <p className="text-sm text-muted-foreground">{t.rich(c.revoked_at ? "revoked_on" : "given_on", { date: () => <When key="d" at={c.revoked_at ?? c.granted_at} tz={tz} />, version: c.text_version })}</p>
                    </div>
                    {c.revoked_at ? <Status value="revoked" /> : c.kind === "records_share" && <RevokeConsent id={c.id} />}
                  </ListRow>
                ))}
              </ul>
            </Panel>
          </Part>

          <Part id="your_data" title={t("your_data")}>
            <Panel className="grid gap-8 md:grid-cols-2 md:gap-16">
              <DownloadData />
              <DeleteAccount coOwner={role === "co_owner"} visits={visits.filter((v) => isUpcoming(v, now) && v.status !== "pending_payment")} tz={tz} />
            </Panel>
          </Part>
        </div>
      </div>
    </Page>
  );
}

/** One part of Settings, with a line on what it is for. The menu jumps to its id. */
const Part = ({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) => (
  <section id={id} aria-labelledby={`${id}-title`} className="grid scroll-mt-4 grid-cols-[minmax(0,1fr)] gap-4 md:scroll-mt-8">
    <div>
      <h2 id={`${id}-title`} className="font-display text-[1.75rem] leading-9">{title}</h2>
      {note && <p className="mt-1 text-muted-foreground">{note}</p>}
    </div>
    {children}
  </section>
);
