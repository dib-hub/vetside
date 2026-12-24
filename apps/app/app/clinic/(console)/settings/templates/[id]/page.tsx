import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { TemplateForm } from "@/components/clinic/setup/template-form";
import { StaffOnly } from "@/components/clinic/staff-only";
import { getClinic, getTemplates } from "@/lib/clinic/data";

type Props = PageProps<"/clinic/settings/templates/[id]">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("template") };
}

export default function TemplatePage({ params }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="settings.manage" screen="templates">
        <EditTemplate params={params} />
      </StaffOnly>
    </Suspense>
  );
}

async function EditTemplate({ params }: Pick<Props, "params">) {
  const [{ id }, clinic, templates, t] = await Promise.all([params, getClinic(), getTemplates(), getTranslations()]);
  const template = templates.find((item) => item.id === id);
  if (!template) notFound();

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ScreenHeader
        title={template.name}
        about={t(`setup.templates.kinds.${template.kind}`)}
        back={{ href: "/clinic/settings/templates", label: t("console.screens.templates") }}
      />
      <TemplateForm template={template} clinicName={clinic.name} />
    </div>
  );
}
