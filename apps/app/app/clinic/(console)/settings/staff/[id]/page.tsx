import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ReadOnlyProvider } from "@/components/clinic/read-only";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffProfileForm } from "@/components/clinic/setup/staff-profile-form";
import { NoAccess } from "@/components/clinic/staff-only";
import { mayOpen } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getStaffMembers } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";

type Props = PageProps<"/clinic/settings/staff/[id]">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("staff-profile") };
}

export default function StaffProfilePage({ params }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffProfile params={params} />
    </Suspense>
  );
}

async function StaffProfile({ params }: Pick<Props, "params">) {
  const [{ id }, viewer, t] = await Promise.all([params, getStaff(), getTranslations()]);
  const canManage = mayOpen(viewer.role, "settings.manage");
  const isSelf = viewer.id === id;
  if (!canManage && !isSelf) return <NoAccess screen="staff-profile" />;

  const [clinic, staff] = await Promise.all([getClinic(), getStaffMembers()]);
  const member = staff.find((person) => person.id === id);
  if (!member) notFound();

  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <ScreenHeader
        title={member.fullName}
        about={member.email}
        back={
          canManage
            ? { href: "/clinic/settings/staff", label: t("console.screens.staff") }
            : { href: "/clinic/settings", label: t("console.screens.settings") }
        }
      />
      <ReadOnlyProvider isReadOnly={viewer.isReadOnly}>
        <StaffProfileForm
          member={member}
          today={dateInZone(clinic.now, clinic.timezone)}
          canManage={canManage}
          isSelf={isSelf}
        />
      </ReadOnlyProvider>
    </div>
  );
}
