"use client";

import { ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Rule, RuleDecision } from "@/lib/clinic/data";
import type { RegionCode } from "@/lib/clinic/regions";
import { currentPath, prescribingLimits, stricterPaths, type VisitPath } from "@/lib/clinic/visit-path";
import type { Option } from "../filter";
import { RuleAnswer } from "../rule-answer";
import { SidePanel } from "../side-panel";
import { StricterPathForm } from "./stricter-path-form";

/** What the rules allow for this visit and why. A vet may choose something stricter, never something looser. */
export function RulesCard({
  decision,
  rules,
  region,
  vetName,
  staff,
  canChoose,
  onChoose,
}: {
  decision: RuleDecision | null;
  /** The rules behind the decision. */
  rules: Rule[];
  region: RegionCode;
  vetName: string;
  staff: Option[];
  canChoose: boolean;
  onChoose: (path: VisitPath, reason: string) => void;
}) {
  const t = useTranslations("visit.rules");
  const tRules = useTranslations("rules");
  const tRegions = useTranslations("regions");
  const [isChoosing, setIsChoosing] = useState(false);
  const [hasChosen, setHasChosen] = useState(false);

  const limits = prescribingLimits(decision);
  const options = decision ? stricterPaths(decision) : [];
  const sources = rules.filter(({ sourceUrl }, index) => rules.findIndex((rule) => rule.sourceUrl === sourceUrl) === index);

  return (
    <section
      aria-labelledby="rules-title"
      className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 text-sm text-card-foreground"
    >
      <h2 id="rules-title" tabIndex={-1} className="scroll-mt-20 font-display text-xl outline-none">
        {t("title")}
      </h2>
      {!decision ? (
        <p>{t("inClinic")}</p>
      ) : (
        <>
          <p role="status" className="sr-only">
            {hasChosen && t("changed", { path: t(`paths.${currentPath(decision)}.title`) })}
          </p>
          <div className="flex flex-col gap-1">
            <p className="text-base font-medium">{t(`paths.${currentPath(decision)}.title`)}</p>
            <p>{t(`paths.${currentPath(decision)}.about`)}</p>
          </div>

          {limits?.isAllowed && (
            <dl className="divide-y divide-border border-y border-border tabular-nums">
              {(
                [
                  ["supply", [tRules("answers.days", { count: limits.maxSupplyDays })]],
                  ["refills", [tRules("answers.refills", { count: limits.maxRefills })]],
                  [
                    "inPersonOnly",
                    limits.blockedDrugClasses.length > 0
                      ? limits.blockedDrugClasses.map((drugClass) => tRules(`drugClasses.${drugClass}`))
                      : [t("noBlockedClasses")],
                  ],
                ] as const
              ).map(([key, lines]) => (
                <div key={key} className="py-2">
                  <dt className="text-muted-foreground">{t(key)}</dt>
                  {lines.map((line) => (
                    <dd key={line}>{line}</dd>
                  ))}
                </div>
              ))}
            </dl>
          )}

          {decision.stricter.length > 0 && (
            <div className="flex flex-col gap-3 border-l-2 border-primary pl-3">
              {decision.stricter.map(({ path, reason, chosenById }) => (
                <div key={path} className="flex flex-col gap-1">
                  <p className="font-medium">
                    {t("chosenBy", {
                      name: staff.find(({ id }) => id === chosenById)?.name ?? "",
                      path: t(`paths.${path}.title`),
                    })}
                  </p>
                  <p className="wrap-break-word">{reason}</p>
                </div>
              ))}
              <p className="text-muted-foreground">{t("rulesAllowed", { path: t(`paths.${decision.path}.title`) })}</p>
            </div>
          )}

          <div>
            <h3 className="mb-1 font-medium">{t("why")}</h3>
            <ul className="flex flex-col gap-1">
              {decision.reasons.map((reason) => (
                <li key={reason}>{t(`reasons.${reason}`, { vet: vetName, region: tRegions(region) })}</li>
              ))}
            </ul>
          </div>

          {rules.length > 0 && (
            <details className="group border-t border-border pt-2">
              <summary className="-mx-2 flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-sm px-2 font-medium transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground [&::-webkit-details-marker]:hidden">
                <ChevronRightIcon
                  aria-hidden
                  strokeWidth={1.5}
                  className="size-5 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-open:rotate-90"
                />
                {t("rulesUsed", { count: rules.length })}
              </summary>
              <dl className="divide-y divide-border">
                {rules.map((rule) => (
                  <div key={rule.id} className="py-2">
                    <dt className="text-muted-foreground">{tRules(`questions.${rule.key}`)}</dt>
                    <dd>
                      <RuleAnswer rule={rule} />
                    </dd>
                  </div>
                ))}
              </dl>
              <ul>
                {sources.map(({ sourceUrl, sourceName }) => (
                  <li key={sourceUrl}>
                    <a
                      href={sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="-mx-2 inline-block rounded-sm px-2 py-3 text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
                    >
                      <span className="sr-only">{tRules("source")} </span>
                      {sourceName}
                      <span className="sr-only"> {tRules("opensNewTab")}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {canChoose && options.length > 0 && (
            <Button variant="outline" className="self-start" onClick={() => setIsChoosing(true)}>
              {t("open")}
            </Button>
          )}
          <SidePanel
            title={t("open")}
            about={t("openAbout")}
            isOpen={isChoosing}
            onClose={() => setIsChoosing(false)}
            focusAfter="rules-title"
          >
            <StricterPathForm
              paths={options}
              onChoose={(path, reason) => {
                onChoose(path, reason);
                setHasChosen(true);
                setIsChoosing(false);
              }}
            />
          </SidePanel>
        </>
      )}
    </section>
  );
}
