import { getLocale, getTranslations } from "next-intl/server";
import { AuditLog } from "@/components/clinic/audit-log";
import { BillingSection } from "@/components/clinic/billing/billing-section";
import { GrowthOnly } from "@/components/clinic/growth-only";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import {
  getAuditLog,
  getClinic,
  getClinicPage,
  getImports,
  getPatients,
  getServices,
  getStaffMembers,
  getTemplates,
} from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { NOTIFICATION_KINDS, NOTIFICATION_RULES } from "@/lib/clinic/notifications";
import { COUNTRIES, type Country } from "@/lib/clinic/regions";
import { completedSteps, type SettingsKey } from "@/lib/clinic/setup";
import type { Option } from "../filter";
import { NotificationSettings } from "../notifications/notification-settings";
import { RowLink } from "../row-link";
import { ClinicPageForm } from "./clinic-page-form";
import { ErPartnerForm } from "./er-partner-form";
import { ImportManager } from "./import-manager";
import { LocationsForm } from "./locations-form";
import { PaymentsForm } from "./payments-form";
import { ProfileForm } from "./profile-form";
import { RulesList } from "./rules-list";
import { ServicesForm } from "./services-form";
import { StaffManager } from "./staff-manager";

/** The content of one setup section. Settings and onboarding both show it. */
export async function SetupSection({ section }: { section: SettingsKey }) {
  const clinic = await getClinic();
  switch (section) {
    case "clinic-profile":
      return <ProfileForm clinic={clinic} timeZones={timeZonesByCountry(await getLocale(), new Date(clinic.now))} />;
    case "locations":
      return <LocationsForm locations={clinic.locations} />;
    case "services":
      return <ServicesForm services={await getServices()} currency={clinic.settings.currency} />;
    case "staff":
      return <StaffManager staff={await getStaffMembers()} today={dateInZone(clinic.now, clinic.timezone)} />;
    case "payments":
      return <PaymentsForm settings={clinic.settings} />;
    case "er-partner":
      return <ErPartnerForm partner={clinic.settings.erPartner} />;
    case "templates":
      return <TemplateList />;
    case "audit-log":
      return (
        <AuditLog
          entries={await getAuditLog()}
          people={await getPeople()}
          timeZone={clinic.timezone}
          currency={clinic.settings.currency}
        />
      );
    case "imports":
      return (
        <ImportManager
          history={await getImports()}
          known={(await getPatients()).map(({ name, microchip, owner: { email, phone } }) => ({ name, microchip, owner: { email, phone } }))}
          people={await getPeople()}
          viewerId={(await getStaff()).id}
          country={clinic.country}
          now={clinic.now}
          today={dateInZone(clinic.now, clinic.timezone)}
          timeZone={clinic.timezone}
        />
      );
    case "rules":
      return <RulesList />;
    case "clinic-page":
      return (
        <GrowthOnly screen="clinic-page" heading="h2">
          <ClinicPageSection />
        </GrowthOnly>
      );
    case "billing":
      return <BillingSection />;
    case "notifications": {
      const viewer = await getStaff();
      return (
        <NotificationSettings
          kinds={NOTIFICATION_KINDS.filter((kind) => can({ ...viewer, isReadOnly: false }, NOTIFICATION_RULES[kind].capability))}
        />
      );
    }
    default:
      throw new Error(`The section ${section} is not built yet`);
  }
}

async function ClinicPageSection() {
  const [clinic, page, services, staff, imports] = await Promise.all([
    getClinic(),
    getClinicPage(),
    getServices(),
    getStaffMembers(),
    getImports(),
  ]);
  return (
    <ClinicPageForm
      page={page}
      clinic={{ name: clinic.name, slug: clinic.slug, locations: clinic.locations }}
      team={staff
        .filter(({ showOnPage }) => showOnPage)
        .map(({ id, fullName, role, credentials, species, languages, bio }) => ({
          id,
          fullName,
          role,
          credentials,
          species,
          languages,
          bio,
        }))}
      savedSteps={completedSteps(clinic, services, staff, imports)}
    />
  );
}

async function getPeople(): Promise<Option[]> {
  return (await getStaffMembers()).map(({ id, fullName }) => ({ id, name: fullName }));
}

const TEMPLATE_KINDS = ["email", "follow_up", "reminder", "saved_reply", "auto_reply"] as const;

async function TemplateList() {
  const [templates, t] = await Promise.all([getTemplates(), getTranslations("setup.templates")]);
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      {TEMPLATE_KINDS.filter((kind) => templates.some((template) => template.kind === kind)).map((kind) => (
        <section key={kind} aria-labelledby={`${kind}-title`}>
          <h2 id={`${kind}-title`} className="mb-2 font-display text-xl">
            {t(`kinds.${kind}`)}
          </h2>
          <ul className="divide-y divide-border border-y border-border">
            {templates
              .filter((template) => template.kind === kind)
              .map(({ id, name, subject, body }) => (
                <li key={id}>
                  <RowLink href={`/clinic/settings/templates/${id}`} title={name} about={subject || body} />
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function timeZonesByCountry(locale: string, now: Date): Record<Country, Option[]> {
  const zones = COUNTRIES.map((country) => {
    // Node has this method, but TypeScript's own types do not list it yet.
    const region = new Intl.Locale(`und-${country}`) as Intl.Locale & { getTimeZones(): string[] };
    return [country, region.getTimeZones().map((id) => ({ id, name: timeZoneName(id, locale, now) }))];
  });
  return Object.fromEntries(zones);
}

/** "Pacific Time (Los Angeles)" for America/Los_Angeles. The date matters: some places have changed zone. */
function timeZoneName(id: string, locale: string, now: Date) {
  const parts = new Intl.DateTimeFormat(locale, { timeZone: id, timeZoneName: "longGeneric" }).formatToParts(now);
  const city = id.split("/").slice(1).reverse().join(", ").replaceAll("_", " ");
  return `${parts.find(({ type }) => type === "timeZoneName")?.value} (${city})`;
}
