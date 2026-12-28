"use client";

import { useFormatter, useTranslations } from "next-intl";
import { LICENSE_TONE, StatusBadge } from "@/components/shared/status-badge";
import type { StaffMember } from "@/lib/clinic/data";
import { licenseStatus } from "@/lib/clinic/license";

export function LicenseBadge({ license, today }: { license: StaffMember["licenses"][number]; today: string }) {
  const t = useTranslations();
  const format = useFormatter();
  const status = licenseStatus(license.expiresOn, today);
  return (
    <StatusBadge tone={LICENSE_TONE[status]}>
      {t(`setup.staff.license.${status}`, {
        region: t(`regions.${license.region}`),
        date: format.dateTime(new Date(license.expiresOn), { dateStyle: "medium", timeZone: "UTC" }),
      })}
    </StatusBadge>
  );
}
