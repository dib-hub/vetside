import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { RowLink } from "@/components/clinic/row-link";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { SetupProgress } from "@/components/clinic/setup/setup-progress";
import { StaffOnly } from "@/components/clinic/staff-only";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/roles";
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
  const sections = SETTINGS_SECTIONS.filter(({ capability }) => can(viewer.role, capability));

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <ScreenHeader title={t("console.screens.settings")} />
      {can(viewer.role, "settings.manage") && <SetupStatus />}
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
            >
              {"phase" in section && <StatusBadge tone="neutral">{t("settings.notBuilt")}</StatusBadge>}
            </RowLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function SetupStatus() {
  const [clinic, services, staff, imports, t] = await Promise.all([
    getClinic(),
    getServices(),
    getStaffMembers(),
    getImports(),
    getTranslations("settings"),
  ]);
  const done = completedSteps(clinic, services, staff, imports);
  if (done.includes("publish")) return null;

  return (
    <section
      aria-labelledby="setup-title"
      className="flex flex-wrap items-end justify-between gap-6 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-6"
    >
      <div className="flex w-full max-w-sm flex-col gap-3">
        <h2 id="setup-title" className="font-display text-xl">
          {t("setupTitle")}
        </h2>
        <SetupProgress done={done.length} />
      </div>
      <Button asChild>
        <Link href="/clinic/onboarding">{t("openSetup")}</Link>
      </Button>
    </section>
  );
}
