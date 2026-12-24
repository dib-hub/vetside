import { ChevronRightIcon, CircleCheckIcon } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { StatusBadge } from "@/components/shared/status-badge";
import { getClinic, getPatients, getRules, type Rule } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { LICENSE_REGIONS, type RegionCode } from "@/lib/clinic/regions";
import { CHECK_AGAIN_AFTER_DAYS, rulesFor } from "@/lib/clinic/rules";
import { FinishStep } from "./finish-step";

/** The rules of the clinic's own region, and of every other region its patients live in. Read only. */
export async function RulesList() {
  const [clinic, patients, rules, t] = await Promise.all([getClinic(), getPatients(), getRules(), getTranslations()]);
  const today = dateInZone(clinic.now, clinic.timezone);
  // Without a state the country's own rules count, which are the strictest.
  const home: RegionCode = LICENSE_REGIONS.find((code) => code === clinic.subdivision) ?? clinic.country;
  const others = LICENSE_REGIONS.filter((code) => code !== home && patients.some(({ region }) => region === code));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex max-w-prose flex-col gap-2 text-sm">
        <p>{t("rules.intro")}</p>
        <p>{t("rules.strict", { days: CHECK_AGAIN_AFTER_DAYS })}</p>
      </div>

      <section aria-labelledby="home-rules-title">
        <h2 id="home-rules-title" className="mb-2 font-display text-xl">
          {t("rules.yourRegion", { region: t(`regions.${home}`) })}
        </h2>
        <RegionRules rows={rulesFor(rules, home, today)} />
      </section>

      {others.length > 0 && (
        <section aria-labelledby="other-rules-title">
          <h2 id="other-rules-title" className="mb-2 font-display text-xl">
            {t("rules.otherRegions")}
          </h2>
          <div className="divide-y divide-border border-y border-border">
            {others.map((region) => (
              <details key={region} className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-sm px-2 font-medium transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground [&::-webkit-details-marker]:hidden">
                  <ChevronRightIcon
                    aria-hidden
                    strokeWidth={1.5}
                    className="size-5 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-open:rotate-90"
                  />
                  {t(`regions.${region}`)}
                </summary>
                <div className="pb-6">
                  <RegionRules rows={rulesFor(rules, region, today)} />
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      <FinishStep step="rules">{t("rules.read")}</FinishStep>
    </div>
  );
}

async function RegionRules({ rows }: { rows: ReturnType<typeof rulesFor> }) {
  const [t, format] = await Promise.all([getTranslations("rules"), getFormatter()]);
  const day = (date: string) => format.dateTime(new Date(date), { dateStyle: "medium", timeZone: "UTC" });
  return (
    <dl className="divide-y divide-border border-y border-border text-sm">
      {rows.map(({ key, status, rule }) => (
        <div key={key} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-2">
          <dt>{t(`questions.${key}`)}</dt>
          <dd className="min-w-0">
            <p className="font-medium tabular-nums">
              {status === "verified" ? <Answer rule={rule} /> : t(`strictest.${key}`)}
            </p>
            {status === "stale" ? (
              <StatusBadge tone="attention">{t("stale", { date: day(rule.checkedOn) })}</StatusBadge>
            ) : (
              <p className="flex items-center gap-1 text-muted-foreground">
                {status === "verified" && (
                  <CircleCheckIcon aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-primary" />
                )}
                {status === "verified" ? t("checked", { date: day(rule.checkedOn) }) : t("noRule")}
              </p>
            )}
            {rule && (
              <a
                href={rule.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="-mx-2 -mb-2 inline-block rounded-sm px-2 py-3 text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
              >
                <span className="sr-only">{t("source")} </span>
                {rule.sourceName}
                <span className="sr-only"> {t("opensNewTab")}</span>
              </a>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

async function Answer({ rule }: { rule: Rule }) {
  const [t, format] = await Promise.all([getTranslations("rules"), getFormatter()]);
  switch (rule.key) {
    case "vcpr_validity":
      return t("answers.validity", { inPerson: rule.value.inPersonMonths, video: rule.value.videoMonths });
    case "rx_max_supply_days":
      return t("answers.days", { count: rule.value });
    case "rx_max_refills":
      return t("answers.refills", { count: rule.value });
    case "in_person_drug_classes":
      return format.list(rule.value.map((drugClass) => t(`drugClasses.${drugClass}`)));
    default:
      return t(rule.value ? "answers.yes" : "answers.no");
  }
}
