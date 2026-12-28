import type { Metadata } from "next";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { KeyFacts } from "@/components/clinic/medical-record";
import { Age } from "@/components/clinic/patient-profile";
import { PaymentPanel } from "@/components/clinic/payments/payment-panel";
import { RecordLedger } from "@/components/clinic/record-ledger";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { TabVisit } from "@/components/clinic/tab-visit";
import { BookingOnly } from "@/components/clinic/visits/booking-only";
import { VisitWorkspace } from "@/components/clinic/visits/visit-workspace";
import { can, mayOpen } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import {
  getClinic,
  getPatient,
  getPatientRecord,
  getPayments,
  getRules,
  getServices,
  getStaffMembers,
  getVcprEvents,
  getVets,
  getVisit,
  getVisitFile,
  type Patient,
  type Visit,
} from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { agreedToAi, splitRecord } from "@/lib/clinic/patient-record";
import ConsoleNotFound from "../../not-found";
import { vcprValidity } from "@/lib/clinic/vcpr";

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
  const { id } = await params;
  const [viewer, clinic, services, vets, visit] = await Promise.all([
    getStaff(),
    getClinic(),
    getServices(),
    getVets(),
    getVisit(id),
  ]);
  if (!visit) {
    return (
      <TabVisit>
        <ConsoleNotFound />
      </TabVisit>
    );
  }
  // The same for money: other roles are sent nothing about it.
  const payment = mayOpen(viewer.role, "payments.manage") && <VisitPayment visit={visit} />;
  // An owner who stopped sharing still has a booking and its payment.
  const patient = await getPatient(visit.patientId);
  // Without this capability nothing clinical is read, so nothing clinical is sent.
  if (patient && can(viewer, "patients.clinical")) return <Workspace visit={visit} patient={patient} payment={payment} />;
  return (
    <BookingOnly
      visit={visit}
      vets={vets}
      services={services}
      clinic={{ timezone: clinic.timezone, locations: clinic.locations }}
      payment={payment}
      isShared={patient !== undefined}
    />
  );
}

async function VisitPayment({ visit }: { visit: Visit }) {
  const [viewer, { now, timezone, settings }, payments, staff] = await Promise.all([
    getStaff(),
    getClinic(),
    getPayments(visit.id),
    getStaffMembers(),
  ]);
  return (
    <PaymentPanel
      visit={visit}
      payments={payments}
      staff={staff.map((member) => ({ id: member.id, name: member.fullName }))}
      viewerId={viewer.id}
      clinic={{ now, timezone, settings }}
      canManage={can(viewer, "payments.manage")}
    />
  );
}

async function Workspace({
  visit,
  patient,
  payment,
}: {
  visit: Visit;
  patient: Patient;
  payment: React.ReactNode;
}) {
  const [t, viewer, { now, timezone }, services, staff, file, rules, events, items] = await Promise.all([
    getTranslations(),
    getStaff(),
    getClinic(),
    getServices(),
    getStaffMembers(),
    getVisitFile(visit.id),
    getRules(),
    getVcprEvents(),
    getPatientRecord(patient.id),
  ]);
  const today = dateInZone(now, timezone);
  const record = splitRecord(items, today);
  const patientHref = `/clinic/patients/${patient.id}`;

  return (
    <VisitWorkspace
      visit={visit}
      file={file}
      exams={events.filter(({ patientId }) => patientId === patient.id)}
      validity={vcprValidity(rules, patient.region, today)}
      rules={rules.filter((rule) => file.decision?.ruleIds.includes(rule.id))}
      region={patient.region}
      serviceName={services.find(({ id }) => id === visit.serviceId)?.name ?? ""}
      hasAiConsent={agreedToAi(patient)}
      staff={staff.map((member) => ({ id: member.id, name: member.fullName }))}
      viewerId={viewer.id}
      clinic={{ now, timezone }}
      canWrite={can(viewer, "visits.write")}
      canRun={can(viewer, "visits.run")}
      canApprove={can(viewer, "owner_summaries.approve")}
      canEstimate={can(viewer, "estimates.write")}
      canRefer={can(viewer, "referrals.manage")}
      safety={{
        allergies: record.allergies.map(({ name }) => name),
        unconfirmedAllergies: record.unconfirmed.filter(({ kind }) => kind === "allergy").map(({ name }) => name),
        weightKg: patient.weightKg,
      }}
      payment={payment}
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
