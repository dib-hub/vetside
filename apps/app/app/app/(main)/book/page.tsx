import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Booking } from "@/components/owner/booking";
import { Fresh } from "@/components/shared/fresh";
import { ClinicSearch } from "@/components/owner/clinic-search";
import { Page } from "@/components/owner/page";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { getCheckIn, getClinicInvites, getLinkedClinics, getOwner, getPayments, getPets, getReminders } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.book"))("title") };
}

export default async function BookPage({ searchParams }: PageProps<"/app/book">) {
  const viewer = await getOwner();
  const [q, t, pets, clinics, reminders, { payments, cards }] = await Promise.all([searchParams, getTranslations("owner.book"), getPets(), getLinkedClinics(), getReminders(), getPayments()]);
  const living = pets.filter((p) => !p.deceased_at);

  if (!clinics.length) return <Page narrow title={t("invite_title")} intro={t("invite_body")}><ClinicSearch invites={await getClinicInvites()} tz={viewer.profile.timezone} /></Page>;
  if (!living.length)
    return <Page title={t("title")}><Empty title={t("no_pets")} action={<LinkButton href="/app/pets/new">{t("add_pet")}</LinkButton>} /></Page>;

  // A link for a pet that can't be booked leaves the choice open, so nobody books for the wrong pet.
  const pet = q.pet ? living.find((p) => p.id === q.pet) : living[0];
  const reminder = reminders.find((r) => r.id === q.reminder && r.pet_id === pet?.id && r.status === "due" && !r.booking);
  const asked = typeof q.check === "string" ? await getCheckIn(q.check) : null;
  const check = asked?.pet_id === pet?.id ? asked : null;
  const words = await getTranslations("owner.check");
  const reason = check ? [words(`problem_${check.problem}`), check.details, words(`since_${check.since}`)].filter(Boolean).join(". ") : (reminder?.title ?? "");
  return (
    <Fresh on={`${q.pet}/${q.mode}/${q.check}/${q.reminder}/${q.clinic}`}>
      <Booking
        pets={living}
        clinics={clinics}
        cards={cards}
        tz={viewer.profile.timezone}
        serverNow={viewer.now}
        initial={{ petId: pet?.id ?? null, clinicId: clinics.find((c) => c.id === (q.clinic ?? pet?.clinic_id))?.id ?? clinics[0].id, mode: q.mode === "video" || q.mode === "in_person" ? q.mode : null, reason, checkId: check?.id ?? null, reminderId: reminder?.id ?? null, firstPaid: !payments.some((p) => p.kind === "charge" && p.status === "paid") }}
      />
    </Fresh>
  );
}
