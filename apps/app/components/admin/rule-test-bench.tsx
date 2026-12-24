"use client";

import { useState } from "react";
import { REQUESTED_MODES, type Decision } from "@repo/core/rules/engine";
import { DRUG_CLASSES, type RuleKey } from "@repo/core/rules/keys";
import { useTranslations } from "next-intl";
import { Columns } from "@/components/shared/columns";
import { Banner } from "@/components/shared/banner";
import { CheckRow } from "@/components/shared/check-row";
import { Choices } from "@/components/shared/choices";
import { aria, Field } from "@/components/shared/field";
import { Panel } from "@/components/shared/panel";
import { ActionError } from "@/components/shared/problem";
import { focusFirstProblem, useRun } from "@/components/shared/use-run";
import { Button } from "@/components/shared/button";
import { Input } from "@/components/ui/input";
import { testRules } from "@/lib/actions/admin";
import { toRegion } from "@/lib/admin/logic";
import { RegionSelect } from "./region-picker";
import { useDrugClassList } from "./rule-answer";

type YesNo = "yes" | "no";
type Answer = { decision: Decision; used: RuleKey[] };
type Visit = { region: string; mode: (typeof REQUESTED_MODES)[number]; licensed: YesNo; isNew: YesNo; clinic: string; video: string; drugs: (typeof DRUG_CLASSES)[number][]; at: string };

/** Runs the real rules engine on a made-up visit. Nothing is saved. */
export function RuleTestBench({ initialRegion, today }: { initialRegion: string; today: string }) {
  const t = useTranslations("admin.test");
  const rules = useTranslations("admin.rules");
  const { run, pending, error } = useRun();
  const [visit, setVisit] = useState<Visit>({ region: initialRegion, mode: "video", licensed: "yes", isNew: "no", clinic: "", video: "", drugs: [], at: today });
  const [tried, setTried] = useState(false);
  const [answer, setAnswer] = useState<(Answer & { visit: Visit }) | null>(null);
  const set = (change: Partial<Visit>) => setVisit({ ...visit, ...change });
  const noDate = tried && !visit.at ? "date" : undefined;
  const yesNo = [{ value: "yes", label: rules("yes") }, { value: "no", label: rules("no") }] as const;

  return (
    <Columns className="gap-8">
      <Panel>
        <form noValidate className="grid gap-6" onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          focusFirstProblem(e.currentTarget);
          if (!visit.region || !visit.at) return;
          const asked = visit;
          run(
            () => testRules({ region: toRegion(asked.region), licensed: asked.licensed === "yes", is_new: asked.isNew === "yes", last_clinic: asked.clinic || null, last_video: asked.video || null, requested_mode: asked.mode, drug_classes: asked.drugs, at: asked.at }),
            (data) => setAnswer({ visit: asked, ...data }),
          );
        }}>
          <RegionSelect id="test-region" label={t("region")} value={visit.region} onChange={(region) => set({ region })} forVisit />
          <Choices legend={t("mode")} name="mode" value={visit.mode} onChange={(mode) => set({ mode })} options={REQUESTED_MODES.map((m) => ({ value: m, label: t(`asked_${m}`) }))} />
          <Choices legend={t("licensed")} name="licensed" value={visit.licensed} onChange={(licensed) => set({ licensed })} options={[...yesNo]} />
          <Choices legend={t("is_new")} name="is-new" value={visit.isNew} onChange={(isNew) => set({ isNew })} options={[...yesNo]} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="last-clinic" label={t("last_clinic")} hint={t("empty_never")}><Input {...aria("last-clinic")} type="date" value={visit.clinic} onChange={(e) => set({ clinic: e.target.value })} /></Field>
            <Field id="last-video" label={t("last_video")} hint={t("empty_never")}><Input {...aria("last-video")} type="date" value={visit.video} onChange={(e) => set({ video: e.target.value })} /></Field>
          </div>
          <fieldset>
            <legend className="mb-1 text-sm font-medium">{t("drugs")}</legend>
            {DRUG_CLASSES.map((c) => <CheckRow key={c} className="items-center" checked={visit.drugs.includes(c)} onChange={(e) => set({ drugs: e.target.checked ? [...visit.drugs, c] : visit.drugs.filter((x) => x !== c) })}>{rules(`class_${c}`)}</CheckRow>)}
          </fieldset>
          <Field id="visit-day" label={t("day")} error={noDate}><Input {...aria("visit-day", noDate)} type="date" value={visit.at} onChange={(e) => set({ at: e.target.value })} className="max-w-48" /></Field>
          <ActionError error={error} />
          <Button type="submit" disabled={pending || !visit.region}>{pending ? t("running") : t("run")}</Button>
        </form>
      </Panel>
      {/* Only shown while the form still says what was asked, so an answer never sits beside other inputs. */}
      <div role="status">{answer?.visit === visit ? <Result {...answer} /> : <p className="text-muted-foreground">{t("nothing_yet")}</p>}</div>
    </Columns>
  );
}

function Result({ decision: d, used }: Answer) {
  const t = useTranslations("admin.test");
  const rules = useTranslations("admin.rules");
  const listDrugs = useDrugClassList();
  return (
    <Panel className="grid gap-4">
      <div>
        <h2 className="font-display text-xl">{t(`mode_${d.mode}`)}</h2>
        <p className="font-mono text-xs text-muted-foreground">{d.mode}</p>
      </div>
      <div>
        <h3 className="font-medium">{t("allowed")}</h3>
        <ul className="mt-1 list-disc space-y-1 pl-6">{d.allowedActions.map((a) => <li key={a}>{t(`action_${a}`)}</li>)}</ul>
      </div>
      <p>
        {t("limits", { days: d.limits.maxSupplyDays, refills: d.limits.maxRefills })}{" "}
        {d.mode !== "PRESCRIBE_LIMITED" ? t("all_blocked") : d.blockedDrugClasses.length ? t("blocked", { list: listDrugs(d.blockedDrugClasses) }) : t("none_blocked")}
      </p>
      <div>
        <h3 className="font-medium">{t("why")}</h3>
        <ul className="mt-1 list-disc space-y-1 pl-6">{d.reasons.map((r) => <li key={r}>{t(`reason_${r}`)}</li>)}</ul>
      </div>
      {d.fallbacks.length > 0 && (
        <Banner tone="warning">
          <p className="font-medium">{t("fallbacks", { count: d.fallbacks.length })}</p>
          <ul className="mt-1 list-disc space-y-1 pl-6">{d.fallbacks.map((k) => <li key={k}>{rules(`key_${k}`)}</li>)}</ul>
        </Banner>
      )}
      <div>
        <h3 className="font-medium">{t("used")}</h3>
        {used.length ? <ul className="mt-1 list-disc space-y-1 pl-6">{used.map((k) => <li key={k}>{rules(`key_${k}`)}</li>)}</ul> : <p>{t("used_none")}</p>}
        <p className="mt-1 text-sm text-muted-foreground">{t("version", { version: d.rulesVersion })}</p>
      </div>
    </Panel>
  );
}
