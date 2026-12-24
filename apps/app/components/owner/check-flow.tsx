"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MapPin, Phone, Siren } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/shared/button";
import { NativeSelect } from "@/components/shared/native-select";
import { Textarea } from "@/components/ui/textarea";
import { submitCheckIn, tellClinic } from "@/lib/actions/owner";
import type { Species } from "@repo/core";
import { showPhone } from "@repo/core/owner/logic";
import { AMOUNTS, type checkInSchema, PROBLEMS, SINCE, VOMITING_COUNTS } from "@repo/core/owner/schemas";
import type { z } from "zod";
import type { CheckOutcome } from "@/lib/owner/service";
import type { Clinic, Pet, RedFlag } from "@/lib/owner/types";
import { frame, Page } from "@/components/owner/page";
import { List } from "@/components/shared/list";
import { CardGrid, Column, Columns } from "@/components/shared/columns";
import { PetPicture } from "@/components/shared/pet-picture";
import { Choices } from "@/components/shared/choices";
import { aria, Field } from "@/components/shared/field";
import { LinkButton } from "@/components/shared/link-button";
import { Panel } from "@/components/shared/panel";
import { ActionError, Problem } from "@/components/shared/problem";
import { MessageClinic } from "./message-clinic";
import { PhotoPicker } from "./photo-picker";
import { RulesBanner } from "./rules-banner";
import { focusFirstProblem, useRun } from "@/components/shared/use-run";

type CheckAnswers = z.input<typeof checkInSchema>;
const REQUIRED = ["problem", "since", "eating", "energy", "vomiting_count"] as const;
type Answers = { problem: CheckAnswers["problem"] | null; details: string; since: CheckAnswers["since"] | null; eating: CheckAnswers["eating"] | null; energy: CheckAnswers["energy"] | null; vomiting_count: CheckAnswers["vomiting_count"] | null };

/** Fixed red flags first, then fixed questions: no AI, no diagnosis. With a `visitId`, the answers go to that visit. */
export function CheckFlow({ pets, flags, clinics, initialPet, visitId }: { pets: Pet[]; flags: Partial<Record<Species, RedFlag[]>>; clinics: Clinic[]; initialPet?: string; visitId: string | null }) {
  const t = useTranslations("owner.check");
  const router = useRouter();
  const [petId, setPetId] = useState(initialPet);
  const [step, setStep] = useState<"flags" | "questions">("flags");
  const [emergency, setEmergency] = useState<RedFlag | null>(null);
  const [outcome, setOutcome] = useState<CheckOutcome | null>(null);
  const pet = pets.find((p) => p.id === petId);
  const clinic = clinics.find((c) => c.id === pet?.clinic_id);

  if (!pet)
    return (
      <Page title={t("pick_pet")}>
        <CardGrid className="gap-2 lg:gap-4">
          {pets.map((p) => (
            <button key={p.id} type="button" onClick={() => setPetId(p.id)} className="flex min-h-16 items-center gap-3 rounded-2xl bg-card px-6 py-4 text-left transition-transform duration-200 ease-out hover:-translate-y-0.5 active:bg-muted">
              <PetPicture pet={p} className="size-14 rounded-2xl" />
              <span className="font-display text-xl">{p.name}</span>
            </button>
          ))}
        </CardGrid>
      </Page>
    );
  if (emergency) return <Emergency pet={pet} clinic={clinic} flag={emergency} />;
  if (outcome && clinic) return <Outcomes pet={pet} clinic={clinic} outcome={outcome} />;
  if (step === "flags")
    return <Flags key={pet.id} name={pet.name} flags={flags[pet.species] ?? []} onYes={setEmergency} onClear={() => { setStep("questions"); scrollTo(0, 0); }} />;
  return <Questions pet={pet} clinic={clinic} visitId={visitId} onDone={(o) => { if (visitId) return router.push(`/app/visits/${visitId}`); setOutcome(o); scrollTo(0, 0); }} />;
}

function Flags({ name, flags, onYes, onClear }: { name: string; flags: RedFlag[]; onYes: (flag: RedFlag) => void; onClear: () => void }) {
  const t = useTranslations("owner.check");
  const [clear, setClear] = useState<string[]>([]);
  return (
    <Page title={t("flags_title", { name })} intro={t("flags_intro")}>
      <List cards>
        {flags.map((f) => (
          <li key={f.id} className="py-4">
            <fieldset className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <legend className="float-left min-w-0 flex-1 basis-48 font-medium">{f.text}</legend>
              <span className="flex gap-2">
                <Button variant="outline" onClick={() => onYes(f)}>{t("yes")}<span className="sr-only"> {f.text}</span></Button>
                <Button variant="outline" className="aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground" aria-pressed={clear.includes(f.id)} onClick={() => setClear([...new Set([...clear, f.id])])}>{t("no")}<span className="sr-only"> {f.text}</span></Button>
              </span>
            </fieldset>
          </li>
        ))}
      </List>
      <div className="grid gap-2">
        <Button className="sm:justify-self-start" disabled={clear.length < flags.length} onClick={onClear}>{t("continue")}</Button>
        <p role="status" className="text-sm text-muted-foreground">{clear.length < flags.length && t("flags_left", { count: flags.length - clear.length })}</p>
      </div>
    </Page>
  );
}

function Emergency({ pet, clinic, flag }: { pet: Pet; clinic?: Clinic; flag: RedFlag }) {
  const t = useTranslations("owner.check");
  const { run, pending, error } = useRun();
  const [told, setTold] = useState(false);
  const er = clinic?.er_partner;
  const place = er ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${er.name}, ${er.address}`)}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t("er_search"))}`;
  return (
    <main className={`${frame} grid content-start gap-6 py-6 md:py-8`}>
      <div role="alert" className="grid gap-2 rounded-3xl bg-destructive p-6 md:p-12 text-destructive-foreground">
        <h1 className="flex items-center gap-3 font-display text-[1.75rem] leading-tight"><Siren aria-hidden className="size-8 shrink-0" strokeWidth={1.5} nonScalingStroke />{t("emergency_title")}</h1>
        <p className="text-lg">{er ? t("emergency_call", { clinic: er.name }) : t("emergency_find")}</p>
        <p className="opacity-90">{t("emergency_because", { name: pet.name, flag: flag.text })}</p>
      </div>
      <div className="grid gap-3">
        <Columns className="gap-3 lg:items-stretch">
          {er && <a href={`tel:${er.phone}`} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-destructive px-4 text-lg font-semibold text-destructive-foreground active:opacity-90"><Phone aria-hidden className="size-5" strokeWidth={1.5} />{t("call_er", { number: showPhone(er.phone) })}</a>}
          <LinkButton variant="outline" href={place} target="_blank" rel="noreferrer"><MapPin aria-hidden strokeWidth={1.5} />{t(er ? "directions" : "find_er")}</LinkButton>
          {clinic && (
            <Button variant="outline" disabled={pending || told} onClick={() => run(() => tellClinic(pet.id, flag.id, t("emergency_topic")), () => setTold(true))}>
              {told ? t("told", { clinic: clinic.name }) : t("tell_clinic")}
            </Button>
          )}
        </Columns>
        <ActionError error={error} />
      </div>
      {er && <p className="text-muted-foreground">{er.address}</p>}
    </main>
  );
}

function Questions({ pet, clinic, visitId, onDone }: { pet: Pet; clinic?: Clinic; visitId: string | null; onDone: (o: CheckOutcome) => void }) {
  const t = useTranslations("owner.check");
  const invalid = useTranslations("shared.validation");
  const { run, pending, error } = useRun();
  const [a, setA] = useState<Answers>({ problem: null, details: "", since: null, eating: null, energy: null, vomiting_count: null });
  const [photos, setPhotos] = useState<{ name: string; preview: string | null }[]>([]);
  const [tried, setTried] = useState(false);
  const set = (change: Partial<Answers>) => setA({ ...a, ...change });
  const missing = REQUIRED.filter((k) => !a[k]);
  const problem = (k: (typeof REQUIRED)[number]) => (tried && !a[k] ? invalid("required") : undefined);

  const submit = () => {
    setTried(true);
    const { problem, since, eating, energy, vomiting_count } = a;
    if (!problem || !since || !eating || !energy || !vomiting_count) return;
    const answers = { pet_id: pet.id, visit_id: visitId, problem, since, eating, energy, vomiting_count, details: a.details, attachments: photos.map((p) => p.name) };
    run(() => submitCheckIn(answers), onDone);
  };

  if (!clinic && !visitId)
    return (
      <Page title={t("no_clinic_title")} intro={t("no_clinic_body")}>
        <LinkButton href="/app/book" className="justify-self-start">{t("link_clinic")}</LinkButton>
      </Page>
    );
  return (
    <Page title={t("questions_title", { name: pet.name })} intro={t("questions_intro")}>
      <form noValidate className="grid gap-8" onSubmit={(e) => { e.preventDefault(); submit(); focusFirstProblem(e.currentTarget); }}>
        <Columns className="gap-8">
          <Column className="gap-8">
            <Field id="problem" label={t("main_problem")} error={tried && !a.problem ? "required" : undefined}>
              <NativeSelect {...aria("problem", tried && !a.problem)} value={a.problem ?? ""} onChange={(e) => set({ problem: PROBLEMS.find((p) => p === e.target.value) ?? null })}>
                <option value="">{t("choose")}</option>
                {PROBLEMS.map((p) => <option key={p} value={p}>{t(`problem_${p}`)}</option>)}
              </NativeSelect>
            </Field>
            <Field id="details" label={t("details")} hint={t("details_hint")}>
              <Textarea {...aria("details")} rows={4} maxLength={2000} value={a.details} onChange={(e) => set({ details: e.target.value })} />
            </Field>
            <Choices legend={t("since")} error={problem("since")} name="since" value={a.since} onChange={(since) => set({ since })} options={SINCE.map((v) => ({ value: v, label: t(`since_${v}`) }))} />
          </Column>
          <Column className="gap-8">
            <Choices legend={t("eating")} error={problem("eating")} name="eating" value={a.eating} onChange={(eating) => set({ eating })} options={AMOUNTS.map((v) => ({ value: v, label: t(`amount_${v}`) }))} />
            <Choices legend={t("energy")} error={problem("energy")} name="energy" value={a.energy} onChange={(energy) => set({ energy })} options={AMOUNTS.map((v) => ({ value: v, label: t(`energy_${v}`) }))} />
            <Choices legend={t("vomiting")} error={problem("vomiting_count")} name="vomiting" value={a.vomiting_count} onChange={(vomiting_count) => set({ vomiting_count })} options={VOMITING_COUNTS.map((v) => ({ value: v, label: t(`count_${v}`) }))} />
            <PhotoPicker label={t("add_photos")} hint={t("photos_hint")} video value={photos} onChange={setPhotos} />
          </Column>
        </Columns>
        <div className="grid gap-2">
          <div role="alert">{tried && missing.length > 0 && <Problem>{t("answer_all", { count: missing.length })}</Problem>}</div>
          <ActionError error={error} />
          <Button type="submit" className="sm:justify-self-start" disabled={pending}>{pending ? t("sending") : t(visitId ? "send_answers" : "see_options")}</Button>
        </div>
      </form>
    </Page>
  );
}

function Outcomes({ pet, clinic, outcome }: { pet: Pet; clinic: Clinic; outcome: CheckOutcome }) {
  const t = useTranslations("owner.check");
  const book = (mode: string) => `/app/book?pet=${pet.id}&mode=${mode}&check=${outcome.check_id}`;
  const [first] = outcome.options;
  return (
    <Page title={t("options_title", { name: pet.name })} intro={t("options_intro", { clinic: clinic.name })}>
      <RulesBanner decision={outcome.decision} />
      <Columns className="gap-3">
        {outcome.options.map((o) =>
          o === "message" ? (
            <div key={o} className="grid gap-3"><MessageClinic petId={pet.id} clinicId={clinic.id} topic={t("message_topic")} label={t("message")} /></div>
          ) : (
            <LinkButton key={o} variant={o === first ? "default" : "outline"} href={book(o)}>{t(`book_${o}`)}</LinkButton>
          ),
        )}
      </Columns>
      <Panel className="text-muted-foreground">{t("not_a_diagnosis")}</Panel>
    </Page>
  );
}

