import { CheckIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

/** The brand's mark for what a person approved. Never use it on a draft, and at most once in a card. */
export function ApprovalStamp({ by, at, timeZone }: { by: string; at: string; timeZone: string }) {
  const t = useTranslations("common.stamp");
  const format = useFormatter();
  const moment = new Date(at);
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="flex size-12 shrink-0 rounded-full border-[1.5px] border-primary p-0.75 text-primary"
      >
        <span className="flex size-full items-center justify-center rounded-full border border-dashed border-primary">
          <CheckIcon strokeWidth={1.5} className="size-5" />
        </span>
      </span>
      <p className="min-w-0 text-sm">
        <span className="block font-mono text-xs tracking-[0.14em] text-primary uppercase">
          {t("approved", { date: format.dateTime(moment, { month: "short", day: "numeric", timeZone }) })}
        </span>
        {t("by", { name: by, time: format.dateTime(moment, { hour: "numeric", minute: "2-digit", timeZone }) })}
      </p>
    </div>
  );
}
