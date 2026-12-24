import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { NotBuilt } from "@/components/clinic/not-built";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { SetupSection } from "@/components/clinic/setup/setup-section";
import { StaffOnly } from "@/components/clinic/staff-only";
import { Button } from "@/components/ui/button";
import { SETTINGS_SECTIONS } from "@/lib/clinic/setup";

type Props = PageProps<"/clinic/settings/[section]">;

async function findSection(params: Props["params"]) {
  const { section } = await params;
  return SETTINGS_SECTIONS.find(({ key }) => key === section);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [section, t] = await Promise.all([findSection(params), getTranslations("console.screens")]);
  return { title: t(section?.key ?? "settings") };
}

export default function SettingsSectionPage({ params }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <Section params={params} />
    </Suspense>
  );
}

async function Section({ params }: Pick<Props, "params">) {
  const [section, t] = await Promise.all([findSection(params), getTranslations()]);
  if (!section) notFound();

  return (
    <StaffOnly capability={section.capability} screen={section.key}>
      {"phase" in section ? (
        <NotBuilt screen={section.key} phase={section.phase}>
          <Button asChild variant="outline">
            <Link href="/clinic/settings">{t("console.screens.settings")}</Link>
          </Button>
        </NotBuilt>
      ) : (
        <div className="flex max-w-4xl flex-col gap-8">
          <ScreenHeader
            title={t(`console.screens.${section.key}`)}
            about={t(`settings.about.${section.key}`)}
            back={{ href: "/clinic/settings", label: t("console.screens.settings") }}
          />
          <SetupSection section={section.key} />
        </div>
      )}
    </StaffOnly>
  );
}
