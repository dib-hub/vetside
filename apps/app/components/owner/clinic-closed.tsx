import { useTranslations } from "next-intl";
import { Banner } from "@/components/shared/banner";
import { PhoneLink } from "@/components/shared/phone-link";
import { bannerLink } from "@/components/shared/text-link";
import type { Clinic } from "@/lib/owner/types";

/** For a clinic that is paused or still setting up. `booked` is for a visit that was booked before that. */
export function ClinicClosed({ clinic, booked = false }: { clinic: Clinic; booked?: boolean }) {
  const t = useTranslations("owner.clinics");
  return <Banner tone="warning">{t.rich(booked ? "closed_booked" : "closed", { clinic: clinic.name, number: () => <PhoneLink key="n" number={clinic.phone} className={bannerLink} /> })}</Banner>;
}
