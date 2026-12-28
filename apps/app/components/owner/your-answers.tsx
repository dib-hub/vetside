import { Video } from "lucide-react";
import { useTranslations } from "next-intl";
import { LinkButton } from "@/components/shared/link-button";
import { Panel } from "@/components/shared/panel";
import { Section } from "@/components/shared/section";
import type { CheckIn } from "@/lib/owner/types";

/** What the owner told the clinic about a visit. `change` is where the answers can still be edited. */
export function YourAnswers({ check, change }: { check: CheckIn; change: string | null }) {
  const t = useTranslations("owner.check");
  const visits = useTranslations("owner.visits");
  const answers = [
    [t("main_problem"), t(`problem_${check.problem}`)],
    [t("details"), check.details],
    [t("since"), t(`since_${check.since}`)],
    [t("eating"), t(`amount_${check.eating}`)],
    [t("energy"), t(`energy_${check.energy}`)],
    [t("vomiting"), t(`count_${check.vomiting_count}`)],
  ].filter(([, answer]) => answer);
  return (
    <Section title={visits("answers")} action={change && <LinkButton variant="outline" href={change}>{visits("change_answers")}</LinkButton>}>
      <Panel className="grid gap-6">
        <dl className="grid gap-4 md:grid-cols-2">
          {answers.map(([question, answer]) => (
            <div key={question}>
              <dt className="text-sm text-muted-foreground">{question}</dt>
              <dd className="font-medium wrap-anywhere whitespace-pre-line">{answer}</dd>
            </div>
          ))}
        </dl>
        {check.attachments.length > 0 && (
          <ul aria-label={t("add_photos")} className="flex flex-wrap gap-4">
            {check.attachments.map((a, i) => (
              <li key={i} className="grid w-32 content-start gap-1 text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element -- a small preview kept with the answers */}
                {a.preview ? <img src={a.preview} alt="" className="aspect-square w-full rounded-lg object-cover" /> : <span className="grid aspect-square place-items-center rounded-lg bg-muted text-muted-foreground"><Video aria-hidden className="size-6" strokeWidth={1.5} /></span>}
                <span className="wrap-anywhere">{a.name}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </Section>
  );
}
