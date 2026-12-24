import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { RowLink } from "@/components/clinic/row-link";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { SetupStatus } from "@/components/clinic/setup/setup-status";
import { StaffOnly } from "@/components/clinic/staff-only";
import { mayOpen } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getImports, getServices, getStaffMembers } from "@/lib/clinic/data";
import { completedSteps, SETTINGS_SECTIONS } from "@/lib/clinic/setup";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("settings") };
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="settings.view" screen="settings">
        <Settings />
      </StaffOnly>
    </Suspense>
  );
}

async function Settings() {
  const [viewer, t] = await Promise.all([getStaff(), getTranslations()]);
  const sections = SETTINGS_SECTIONS.filter(({ capability }) => mayOpen(viewer.role, capability));

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <ScreenHeader title={t("console.screens.settings")} />
      {mayOpen(viewer.role, "settings.manage") && <Setup />}
      <ul className="divide-y divide-border border-y border-border">
        <li>
          <RowLink
            href={`/clinic/settings/staff/${viewer.id}`}
            title={t("console.screens.my-profile")}
            about={t("settings.about.my-profile")}
          />
        </li>
        {sections.map((section) => (
          <li key={section.key}>
            <RowLink
              href={`/clinic/settings/${section.key}`}
              title={t(`console.screens.${section.key}`)}
              about={t(`settings.about.${section.key}`)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

async function Setup() {
  const [{ plan }, clinic, services, staff, imports] = await Promise.all([
    getStaff(),
    getClinic(),
    getServices(),
    getStaffMembers(),
    getImports(),
  ]);
  return <SetupStatus savedSteps={completedSteps(clinic, services, staff, imports)} plan={plan} />;
}
