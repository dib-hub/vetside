import { useTranslations } from "next-intl";

export function ImportHeading({ step, title, about }: { step: number; title: string; about: string }) {
  const t = useTranslations("imports");
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm text-muted-foreground tabular-nums">{t("stepOf", { step, total: 3 })}</p>
      <h2 id="import-title" tabIndex={-1} className="font-display text-xl outline-none">
        {title}
      </h2>
      <p className="max-w-prose text-muted-foreground">{about}</p>
    </div>
  );
}
