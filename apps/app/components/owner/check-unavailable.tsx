import { MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { Page } from "@/components/owner/page";
import { LinkButton } from "@/components/shared/link-button";
import { List, ListRow } from "@/components/shared/list";
import { PhoneLink } from "@/components/shared/phone-link";
import type { Clinic } from "@/lib/owner/types";

/** The emergency vet of each clinic, with its number. */
export function ErNumbers({ clinics, own = false }: { clinics: Clinic[]; own?: boolean }) {
  const t = useTranslations("owner.check");
  return (
    <List>
      {clinics.flatMap((clinic) => (own ? [clinic, clinic.er_partner] : [clinic.er_partner]).map((c) => (
        <ListRow key={`${clinic.id}/${c.name}`}><span className="font-medium">{c.name}{c !== clinic && <span className="block text-sm font-normal text-muted-foreground">{t("er_near", { city: clinic.city })}</span>}</span><PhoneLink number={c.phone} /></ListRow>
      )))}
    </List>
  );
}

/** Without a signed list of emergency signs, nobody may go on to the questions. */
export function CheckUnavailable({ name, clinics }: { name: string; clinics: Clinic[] }) {
  const t = useTranslations("owner.check");
  return (
    <Page narrow title={t("unavailable_title")} intro={t(clinics.length ? "unavailable_call" : "unavailable_find", { name })}>
      {clinics.length ? <ErNumbers own clinics={clinics} /> : (
        <LinkButton className="justify-self-start" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t("er_search"))}`} target="_blank" rel="noreferrer"><MapPin aria-hidden strokeWidth={1.5} />{t("find_er")}</LinkButton>
      )}
    </Page>
  );
}
