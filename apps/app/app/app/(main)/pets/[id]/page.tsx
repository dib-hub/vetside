import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cn } from "cn";
import { Camera, ChevronLeft, Pill, Siren, TriangleAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { frame } from "@/components/owner/page";
import { bannerLink, textLink } from "@/components/shared/text-link";
import { PetPicture } from "@/components/shared/pet-picture";
import { Button } from "@/components/shared/button";
import { CareCard } from "@/components/owner/care-card";
import { Insurance } from "@/components/owner/insurance";
import { CardGrid } from "@/components/shared/columns";
import { Empty } from "@/components/shared/empty";
import { Fresh } from "@/components/shared/fresh";
import { LinkButton } from "@/components/shared/link-button";
import { List } from "@/components/shared/list";
import { Panel } from "@/components/shared/panel";
import { PhoneLink } from "@/components/shared/phone-link";
import { Section } from "@/components/shared/section";
import { Day, LedgerDate, When } from "@/components/shared/time";
import { EditItem } from "@/components/owner/edit-item";
import { PetClinic } from "@/components/owner/pet-clinic";
import { MemorialActions, PassedAway } from "@/components/owner/passed-away";
import { RefreshWhile } from "@/components/owner/refresh-while";
import { RemovePet } from "@/components/owner/remove-pet";
import { ActionButton } from "@/components/shared/action-button";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { PetFacts } from "@/components/owner/pet-facts";
import { EditPet } from "@/components/owner/pet-form";
import { PlanList } from "@/components/owner/plan-list";
import { Status } from "@/components/shared/status";
import { Timeline } from "@/components/owner/timeline";
import { WeightChart } from "@/components/owner/weight-chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dayKey } from "@repo/core/owner/logic";
import { removeRecord, setMedicineStopped } from "@/lib/actions/owner";
import { getLinkedClinics, getOwner, getPet, type PetDetail } from "@/lib/owner/queries";
import type { Viewer } from "@/lib/owner/types";

/** A phone number big enough to read out. */
const number = "mt-4 inline-flex min-h-11 items-center font-display text-[1.75rem] leading-9 decoration-1 underline-offset-6 lining-nums hover:underline active:underline xl:text-4xl xl:leading-11";
const TABS = ["overview", "timeline", "records", "care", "plans"] as const;

export async function generateMetadata({ params }: PageProps<"/app/pets/[id]">): Promise<Metadata> {
  return { title: (await getPet((await params).id))?.pet.name ?? (await getTranslations("shared.common"))("not_found_title") };
}

export default async function PetPage({ params, searchParams }: PageProps<"/app/pets/[id]">) {
  const viewer = await getOwner();
  const [{ id }, { tab }, t, common] = await Promise.all([params, searchParams, getTranslations("owner.pets"), getTranslations("shared.common")]);
  const detail = await getPet(id);
  if (!detail) notFound();
  const { pet, records, timeline, plans, allergies, upcoming } = detail;
  const unit = viewer.profile.weight_unit;
  const facts = [
    [t("species_label"), t(`species.${pet.species}`)],
    [t("sex"), t(`sex_${pet.sex}`)],
    [t("neutered"), t(`neutered_${pet.neutered === null ? "unknown" : pet.neutered ? "yes" : "no"}`)],
    [t("dob"), pet.dob ? <Day key="dob" date={pet.dob} /> : t("not_set")],
    [t("microchip"), pet.microchip ?? t("not_set")],
    ...(allergies.length ? [] : [[t("allergies"), <>{t("no_allergies")}{!pet.deceased_at && <><br /><Link href={`/app/pets/${id}/records/new?kind=allergy`} className={textLink}>{t("add_allergy")}</Link></>}</>] as const]),
  ] as const;
  const tz = viewer.profile.timezone;
  const uploadHref = `/app/pets/${id}/records/new`;
  const upload = <LinkButton variant="outline" href={uploadHref}>{t("upload")}</LinkButton>;

  return (
    <main className={`${frame} grid grid-cols-[minmax(0,1fr)] content-start gap-6 py-4 md:gap-8`}>
      <Link href="/app/pets" className="-ml-1 inline-flex min-h-11 items-center gap-1 justify-self-start font-semibold text-primary hover:underline active:text-primary-hover"><ChevronLeft aria-hidden className="size-5" strokeWidth={1.5} />{t("title")}</Link>
      <div className={cn("grid overflow-hidden rounded-3xl md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]", allergies.length > 0 && "xl:grid-cols-[minmax(0,4fr)_minmax(0,7fr)_minmax(0,5fr)]")}>
        <div className="relative grid">
          <PetPicture big pet={pet} className="min-h-36 rounded-none md:min-h-92" />
          {!pet.deceased_at && <div className="absolute top-3 left-3"><EditPet pet={pet} unit={unit} trigger={<Button variant="ghost" className="bg-card/90"><Camera aria-hidden strokeWidth={1.5} /><span className="max-md:sr-only">{t(pet.photo_path ? "change_photo" : "add_photo")}</span></Button>} /></div>}
        </div>
        <header className="flex flex-col gap-8 bg-card p-6 md:px-12 md:py-8">
          <div>
            <h1 tabIndex={-1} className="font-display text-5xl leading-14 tracking-[-0.02em] wrap-anywhere outline-none md:text-[4rem] md:leading-18">{pet.name}</h1>
            <p className="text-xl"><PetFacts pet={pet} now={viewer.now} /></p>
            {!pet.deceased_at && (pet.status === "up_to_date"
              ? <Status value={pet.status} className="mt-2" />
              : <Link href="/app/reminders" className={cn(textLink, "mt-2")}><Status value={pet.status} /><span className="sr-only">{t("see_reminders")}</span></Link>)}
          </div>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-8 gap-y-3 sm:grid-cols-2">
            {facts.map(([label, value]) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="font-medium tabular-nums">{value}</dd></div>)}
          </dl>
          {!pet.deceased_at && (
            <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3">
              <LinkButton href={`/app/book?pet=${pet.id}`}>{t("book")}</LinkButton>
              {upload}
              <EditPet pet={pet} unit={unit} trigger={<Button variant="link" size="flush">{t("edit")}</Button>} />
            </div>
          )}
        </header>
        {allergies.length > 0 && (
          <section className="grid content-between gap-4 bg-warning p-6 max-xl:md:col-span-2 md:px-12 md:py-8">
            <TriangleAlert aria-hidden className="size-8 text-warning-foreground md:size-12" strokeWidth={1.5} nonScalingStroke />
            <div className="grid gap-6">
              {allergies.map((a) => (
                <div key={a.id}>
                  <h2 className={cn("font-display text-[1.75rem] leading-9 text-balance wrap-anywhere", allergies.length === 1 && "md:text-5xl md:leading-12")}>{t("allergic_to", { name: a.data.name.toLocaleLowerCase("en") })}</h2>
                  {a.data.value && <p className="mt-2 text-xl">{a.data.value}</p>}
                  <EditItem item={a} />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
      {pet.deceased_at && (
        <Panel className="bg-inverse py-12 text-center text-inverse-foreground">
          <p className="font-display text-[1.75rem] leading-9 italic">{t("memorial", { name: pet.name })}</p>
          <p className="mt-2 text-inverse-foreground/80">{pet.dob && <><Day date={pet.dob} /> – </>}<When at={pet.deceased_at} tz={tz} /></p>
          {upcoming.length > 0 && (
            <div className="mt-6">
              <p>{t("memorial_visits", { count: upcoming.length })}</p>
              <ul>{upcoming.map((v) => <li key={v.id}><Link href={`/app/visits/${v.id}`} className={cn(bannerLink, "outline-inverse-foreground")}><span>{v.service_name}, <When at={v.starts_at} tz={tz} as="full" /></span></Link></li>)}</ul>
            </div>
          )}
          <MemorialActions pet={{ id, name: pet.name, dob: pet.dob }} today={dayKey(new Date(viewer.now).toISOString(), tz)} day={dayKey(pet.deceased_at, tz)} />
        </Panel>
      )}
      <RefreshWhile on={records.some((r) => r.status === "processing")} />
      {/* A link to one tab opens that tab, also when this page was left on another. */}
      <Fresh>
      <Tabs defaultValue={TABS.find((x) => x === tab) ?? "overview"} className="grid grid-cols-[minmax(0,1fr)] gap-8 md:gap-12">
        <TabsList aria-label={t("tabs_label", { name: pet.name })} className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          {TABS.map((x) => <TabsTrigger key={x} value={x}>{t(`tab_${x}`)}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="overview"><Overview detail={detail} viewer={viewer} /></TabsContent>
        <TabsContent value="timeline">
          {timeline.length ? <Timeline events={timeline} /> : <Empty title={t("no_records")} action={upload}>{t("no_records_body")}</Empty>}
        </TabsContent>
        <TabsContent value="records">
          {records.length ? (
            <Section title={t("files")} action={upload}>
              <ul className="divide-y border-y">
                {records.map((r) => (
                  <li key={r.id} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-3 lg:grid-cols-[8rem_minmax(0,1fr)] lg:items-center">
                    <LedgerDate><When at={r.created_at} tz={tz} /></LedgerDate>
                    <div className="grid justify-items-start gap-2 lg:min-h-11 lg:grid-cols-[minmax(0,1fr)_10rem_18rem] lg:items-center lg:gap-6">
                      <a href={r.url} target="_blank" rel="noreferrer" className={cn(textLink, "max-w-full break-words")}>{r.file_name}</a>
                      <Status value={r.status} />
                      <div className="flex flex-wrap gap-2 lg:justify-end lg:justify-self-stretch">
                        {(r.status === "review" || r.status === "failed") && <LinkButton variant="outline" href={uploadHref}>{t(r.status === "review" ? "review" : "enter_manually")}</LinkButton>}
                        <ConfirmButton
                          variant="ghost"
                          label={<>{common("remove")}<span className="sr-only"> {r.file_name}</span></>}
                          title={t("remove_file_title")}
                          body={t("remove_file_body", { file: r.file_name, count: timeline.filter((e) => e.confirmed && e.item?.record_id === r.id).length })}
                          confirm={common("remove")}
                          action={removeRecord.bind(null, r.id)}
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          ) : (
            <Empty title={t("no_records")} action={upload}>{t("no_records_body")}</Empty>
          )}
        </TabsContent>
        <TabsContent value="care"><CareCard petId={pet.id} card={pet.care_card} name={pet.name} canShare={!pet.deceased_at} /></TabsContent>
        <TabsContent value="plans">
          {plans.length ? (
            <CardGrid>
              {plans.map((p) => (
                <Section key={p.visit_id} title={t.rich("plan_from", { date: () => <When at={p.starts_at} tz={tz} /> })} action={<LinkButton variant="link" size="flush" href={`/app/visits/${p.visit_id}`}>{t("see_visit")}</LinkButton>}>
                  <PlanList visitId={p.visit_id} items={p.items} />
                </Section>
              ))}
            </CardGrid>
          ) : (
            <Empty title={t("no_plans")} action={!pet.deceased_at && <LinkButton href={`/app/book?pet=${pet.id}`}>{t("book")}</LinkButton>}>{t("no_plans_body")}</Empty>
          )}
        </TabsContent>
      </Tabs>
      </Fresh>
    </main>
  );
}

async function Overview({ detail: { pet, clinic, medicines, weights, timeline, upcoming, can_remove }, viewer }: { detail: PetDetail; viewer: Viewer }) {
  const { profile } = viewer;
  const [t, clinics] = await Promise.all([getTranslations("owner.pets"), getLinkedClinics()]);
  const choice = clinics.length > 1 && !pet.deceased_at && <PetClinic pet={pet} clinics={clinics} />;
  const add = (kind: "medicine" | "weight") => !pet.deceased_at && <Link href={`/app/pets/${pet.id}/records/new?kind=${kind}`} className={cn(textLink, "shrink-0")}>{t(`add_${kind}`)}</Link>;
  const unpaid = upcoming.filter((v) => v.status === "pending_payment").length;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,9fr)] lg:gap-16 xl:gap-x-24">
      <Section title={t("medicines")} action={add("medicine")}>
        {medicines.length ? (
          <List>
            {medicines.map((m) => (
              <li key={m.id} className="flex items-start gap-6 py-4">
                <Pill aria-hidden className="size-7 shrink-0 text-primary" strokeWidth={1.5} />
                <div>
                  <p className="text-lg leading-6 font-semibold">{m.data.name}</p>
                  <p className="text-muted-foreground tabular-nums">{[m.data.dose, m.data.frequency].filter(Boolean).join(", ")}</p>
                  <div className="flex flex-wrap items-center gap-x-6">
                    {!pet.deceased_at && <ActionButton variant="link" size="flush" label={<>{t("no_longer_given")}<span className="sr-only"> {m.data.name}</span></>} action={setMedicineStopped.bind(null, m.id, true)} />}
                    <EditItem item={m} />
                  </div>
                </div>
              </li>
            ))}
          </List>
        ) : <p className="text-muted-foreground">{t("no_medicines")}</p>}
        {timeline.some((e) => e.item?.data.ended_on) && <p className="text-sm text-muted-foreground">{t("stopped_note")}</p>}
      </Section>
      <Section title={t("weight")} action={add("weight")}><WeightChart points={weights} unit={profile.weight_unit} /></Section>
      <section className="grid gap-4 lg:col-span-2">
        <h2 className="font-display text-[1.75rem] leading-9">{t("contacts")}</h2>
        <div className={cn("grid overflow-hidden rounded-3xl", clinic ? "md:grid-cols-2 xl:grid-cols-[5fr_6fr_5fr]" : "md:grid-cols-2")}>
          {clinic ? (
            <>
              <div className="bg-card p-6 md:px-12 md:py-8">
                <h3 className="text-lg font-semibold">{clinic.name}</h3>
                <p className="text-muted-foreground">{clinic.hours}</p>
                <PhoneLink number={clinic.phone} className={number} />
                {choice && <div className="mt-6">{choice}</div>}
              </div>
              <div className="bg-inverse p-6 text-inverse-foreground md:px-12 md:py-8">
                <h3 className="text-lg font-semibold">{clinic.er_partner.name}</h3>
                <p className="flex items-center gap-1 text-inverse-foreground/80"><Siren aria-hidden className="size-4" strokeWidth={1.5} />{t("er_partner")}</p>
                <PhoneLink number={clinic.er_partner.phone} className={cn(number, "outline-inverse-foreground")} />
                <p className="text-inverse-foreground/80">{clinic.er_partner.address}</p>
              </div>
            </>
          ) : choice ? (
            <div className="bg-card p-6 md:px-12 md:py-8">{choice}</div>
          ) : (
            <div className="grid content-start justify-items-start gap-2 bg-card p-6 md:px-12 md:py-8">
              <h3 className="text-lg font-semibold">{t("no_clinic")}</h3>
              <p className="text-muted-foreground">{t("no_clinic_body")}</p>
              <LinkButton variant="outline" href="/app/settings">{t("link_clinic")}</LinkButton>
            </div>
          )}
          <div className={cn("bg-secondary p-6 text-secondary-foreground md:px-12 md:py-8", clinic && "max-xl:md:col-span-2")}><Insurance petId={pet.id} insurance={pet.insurance} /></div>
        </div>
      </section>
      <div className="flex flex-wrap gap-2 empty:hidden lg:col-span-2">
        {!pet.deceased_at && <PassedAway pet={{ id: pet.id, name: pet.name, dob: pet.dob }} today={dayKey(new Date(viewer.now).toISOString(), profile.timezone)} booked={upcoming.length - unpaid} unpaid={unpaid} />}
        {can_remove && <RemovePet petId={pet.id} name={pet.name} />}
      </div>
    </div>
  );
}
