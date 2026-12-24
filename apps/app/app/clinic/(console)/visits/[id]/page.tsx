import type { Metadata } from "next";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { KeyFacts } from "@/components/clinic/medical-record";
import { Age } from "@/components/clinic/patient-profile";
import { RecordLedger } from "@/components/clinic/record-ledger";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { TabVisit } from "@/components/clinic/tab-visit";
import { BookingOnly } from "@/components/clinic/visits/booking-only";
import { VisitWorkspace } from "@/components/clinic/visits/visit-workspace";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import {
  getClinic,
  getIntakes,
  getPatientRecord,
  getPatients,
  getPlans,
  getRuleDecisions,
  getRules,
  getServices,
  getStaffMembers,
  getVcprEvents,
  getVets,
  getVisitNotes,
  getVisits,
  type Patient,
  type Visit,
} from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { agreedToAi, splitRecord } from "@/lib/clinic/patient-record";
import { rulesFor } from "@/lib/clinic/rules";
import ConsoleNotFound from "../../not-found";

type Props = PageProps<"/clinic/visits/[id]">;

const RECORDS_SHOWN = 5;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("visits") };
}

export default function VisitPage({ params }: Props) {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="visits.view" screen="visits">
        <VisitScreen params={params} />
      </StaffOnly>
    </Suspense>
  );
}

async function VisitScreen({ params }: Pick<Props, "params">) {
  const [{ id }, viewer, clinic, services, vets, visits, patients] = await Promise.all([
    params,
    getStaff(),
    getClinic(),
    getServices(),
    getVets(),
    getVisits(),
    getPatients(),
  ]);
  const visit = visits.find((item) => item.id === id);
  const patient = patients.find((item) => item.id === visit?.patientId);
  if (!visit || !patient) {
    return (
      <TabVisit>
        <ConsoleNotFound />
      </TabVisit>
    );
  }
  // Without this capability nothing clinical is read, so nothing clinical is sent.
  if (can(viewer.role, "patients.clinical")) return <Workspace visit={visit} patient={patient} />;
  return (
    <BookingOnly
      visit={visit}
      vets={vets}
      services={services}
      clinic={{ timezone: clinic.timezone, locations: clinic.locations }}
    />
  );
}

async function Workspace({ visit, patient }: { visit: Visit; patient: Patient }) {
  const [t, viewer, { now, timezone }, services, staff, intakes, notes, plans, decisions, rules, events, items] =
    await Promise.all([
      getTranslations(),
      getStaff(),
      getClinic(),
      getServices(),
      getStaffMembers(),
      getIntakes(),
      getVisitNotes(),
      getPlans(),
      getRuleDecisions(),
      getRules(),
      getVcprEvents(),
      getPatientRecord(patient.id),
    ]);
  const today = dateInZone(now, timezone);
  const record = splitRecord(items, today);
  const ofVisit = <Part extends { visitId: string }>(parts: Part[]) => parts.find(({ visitId }) => visitId === visit.id) ?? null;
  const decision = ofVisit(decisions);
  const validity = rulesFor(rules, patient.region, today).find(({ key }) => key === "vcpr_validity");
  const patientHref = `/clinic/patients/${patient.id}`;

  return (
    <VisitWorkspace
      visit={visit}
      file={{ intake: ofVisit(intakes), note: ofVisit(notes), plan: ofVisit(plans), decision }}
      exams={events.filter(({ patientId }) => patientId === patient.id)}
      validity={validity?.status === "verified" && validity.rule.key === "vcpr_validity" ? validity.rule.value : null}
      rules={rules.filter((rule) => decision?.ruleIds.includes(rule.id))}
      region={patient.region}
      serviceName={services.find(({ id }) => id === visit.serviceId)?.name ?? ""}
      hasAiConsent={agreedToAi(patient)}
      staff={staff.map((member) => ({ id: member.id, name: member.fullName }))}
      viewerId={viewer.id}
      clinic={{ now, timezone }}
      canWrite={can(viewer.role, "visits.write")}
      canRun={can(viewer.role, "visits.run")}
      canApprove={can(viewer.role, "owner_summaries.approve")}
      allergies={record.allergies.map(({ name }) => name)}
      unconfirmedAllergies={record.unconfirmed.filter(({ kind }) => kind === "allergy").map(({ name }) => name)}
      weightKg={patient.weightKg}
      patient={
        <>
          <PatientFacts patient={patient} today={today} />
          <KeyFacts record={record} recordHref={patientHref} />
        </>
      }
      records={
        <section aria-labelledby="records-title" className="flex flex-col gap-2">
          <h2 id="records-title" className="font-display text-xl">
            {t("visit.records")}
          </h2>
          {record.timeline.length > 0 ? (
            <RecordLedger items={record.timeline.slice(0, RECORDS_SHOWN)} />
          ) : (
            <p className="text-sm">{t("patients.clinical.emptyTitle")}</p>
          )}
          <RecordLink href={patientHref}>{t("visit.openRecord")}</RecordLink>
        </section>
      }
    />
  );
}

async function PatientFacts({ patient, today }: { patient: Patient; today: string }) {
  const [t, format] = await Promise.all([getTranslations(), getFormatter()]);
  const { name, species, breed, sex, neutered, bornOn, weightKg, region, owner } = patient;
  const sexGroup = neutered === null ? "sexes" : neutered ? "neutered" : "intact";
  return (
    <section aria-labelledby="patient-title" className="flex flex-col gap-2 text-sm">
      <h2 id="patient-title" className="font-display text-xl">
        {name}
      </h2>
      <ul>
        <li>{t("patients.petDetails", { species: t(`species.${species}`), breed })}</li>
        <li>{t(`patients.profile.${sexGroup}.${sex}`)}</li>
        {bornOn && (
          <li>
            <Age bornOn={bornOn} today={today} />
          </li>
        )}
        <li className="tabular-nums">
          {format.number(weightKg, { style: "unit", unit: "kilogram", maximumFractionDigits: 2 })}
        </li>
        <li>{t("visit.livesIn", { region: t(`regions.${region}`) })}</li>
        <li>{t("today.board.owner", { name: owner.fullName })}</li>
      </ul>
    </section>
  );
}

function RecordLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="-mx-2 inline-flex min-h-11 w-fit items-center rounded-sm px-2 text-sm font-medium text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
    >
      {children}
    </Link>
  );
}
