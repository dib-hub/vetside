import { Fragment } from "react";
import { DAY } from "@repo/core/owner/logic";
import { findRule, lastStarted, notReplaced, ruleAt, STALE_AFTER_DAYS } from "@repo/core/rules/engine";
import { RULE_KEYS, STRICT, type Region, type Rule } from "@repo/core/rules/keys";
import { useLocale, useTranslations } from "next-intl";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { Disclosure } from "@/components/shared/disclosure";
import { List } from "@/components/shared/list";
import { textLink } from "@/components/shared/text-link";
import { Day } from "@/components/shared/time";
import { StampMark } from "@/components/shared/mark";
import { Status } from "@/components/shared/status";
import { withdrawRule } from "@/lib/actions/admin";
import { regionCode, ruleState, versionsOf, waitingRule } from "@/lib/admin/logic";
import { regionName } from "@/lib/admin/region-name";
import { RuleAnswer } from "./rule-answer";
import { RuleEditor } from "./rule-editor";

const plusDays = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

/** All ten rules for one place, including the ones nobody has answered yet. */
export function RegionRules({ rules, region, today }: { rules: Rule[]; region: Region; today: string }) {
  const t = useTranslations("admin.rules");
  const locale = useLocale();
  const place = regionName(regionCode(region), locale);
  return (
    <List>
      {RULE_KEYS.map((key) => {
        const own = ruleAt(rules, region, key, today);
        const used = own ?? findRule(rules, region, key, today);
        const last = lastStarted(rules, region, key, today);
        const next = waitingRule(rules, region, key, today);
        const versions = versionsOf(rules, region, key);
        const counted = notReplaced(versions);
        const newest = versions[0]?.version ?? 0;
        const state = ruleState(used, today);
        const strict = !used || state === "stale";
        const editor = { region, ruleKey: key, newest, current: last?.effective_from ?? null, today, place };
        return (
          <li key={key} className="grid gap-3 py-4 md:grid-cols-[minmax(0,1fr)_auto]">
            <div className="grid content-start gap-2">
              <h2 className="font-medium">{t(`key_${key}`)}</h2>
              <div className="flex flex-wrap items-center gap-2">
                {/* The stamp is only for a rule a person checked against its source. */}
                {own?.source_url && !strict && <StampMark className="text-primary" />}
                <p className="font-display text-xl"><RuleAnswer ruleKey={key} value={strict ? STRICT[key] : used.value} /></p>
                <Status value={state} />
                {used && !own && <Status value="inherited" />}
                {own && !own.source_url && <Status value="no_source" />}
              </div>
              {strict && <p className="text-sm text-muted-foreground">{used ? t.rich("stale_note", { saved: () => <strong key="s" className="font-semibold"><RuleAnswer ruleKey={key} value={used.value} /></strong> }) : last?.effective_to ? t.rich("ended_note", { date: () => <Day key="d" date={last.effective_to ?? ""} /> }) : t("missing_note")}</p>}
              {used && !own && <p className="text-sm text-muted-foreground">{t("inherited_note", { country: regionName(region.country, locale) })}</p>}
              {own && (
                <p className="text-sm text-muted-foreground">
                  {t.rich("in_force", { from: () => <Day key="f" date={own.effective_from} /> })}
                  {own.effective_to && <> {t.rich("until", { to: () => <Day key="t" date={own.effective_to ?? ""} /> })}</>}
                  {". "}
                  {t.rich("checked_on", { date: () => <Day key="c" date={own.checked_on} />, end: () => <Day key="e" date={plusDays(own.checked_on, STALE_AFTER_DAYS)} /> })}
                </p>
              )}
              {own?.source_url && <p className="text-sm"><a href={own.source_url} target="_blank" rel="noreferrer" className={textLink}>{t("source")}<span className="sr-only"> {t(`key_${key}`)}</span></a></p>}
              {next && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Status value="scheduled" />
                  <span>{t.rich("next", { value: () => <strong key="v" className="font-semibold"><RuleAnswer ruleKey={key} value={next.value} /></strong>, date: () => <Day key="d" date={next.effective_from} /> })}</span>
                  <RuleEditor key={next.id} {...editor} base={next} label="edit_next" />
                  <ConfirmButton label={<>{t("withdraw")}<span className="sr-only"> {t(`key_${key}`)}</span></>} title={t("withdraw_title")} body={t("withdraw_body")} confirm={t("withdraw")} action={withdrawRule.bind(null, region, key, next.id, newest)} />
                </div>
              )}
              {(versions.length > 1 || (versions.length > 0 && !own && !next)) && (
                <Disclosure label={t("versions", { count: versions.length })} className="text-sm">
                  <ol className="divide-y border-y">
                    {versions.map((v) => (
                      <li key={v.id} className="py-2">
                        {v.withdrawn
                          ? t.rich("version_withdrawn", { number: v.version, from: () => <Day key="f" date={v.effective_from} /> })
                          : t.rich("version", { number: v.version, value: () => <strong key="v" className="font-semibold"><RuleAnswer ruleKey={key} value={v.value} /></strong>, from: () => <Day key="f" date={v.effective_from} />, until: () => v.effective_to && <Fragment key="u"> {t.rich("until", { to: () => <Day key="t" date={v.effective_to ?? ""} /> })}</Fragment>, checked: () => <Day key="c" date={v.checked_on} /> })}
                        {!v.withdrawn && v.source_url && <> <a href={v.source_url} target="_blank" rel="noreferrer" className={textLink}>{t("source")}<span className="sr-only"> {t("version_number", { number: v.version })}</span></a></>}
                        {!v.withdrawn && !counted.includes(v) && <span className="block text-muted-foreground">{t("replaced")}</span>}
                      </li>
                    ))}
                  </ol>
                </Disclosure>
              )}
            </div>
            <div className="flex flex-wrap content-start gap-2 md:justify-end">
              <RuleEditor key={`${own?.id}-${newest}`} {...editor} base={own} label={own ? "edit" : "set"} />
            </div>
          </li>
        );
      })}
    </List>
  );
}
