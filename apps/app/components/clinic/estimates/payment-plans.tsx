import { useTranslations } from "next-intl";
import type { Clinic } from "@/lib/clinic/data";

/** The payment plan links from Settings. The owner sees them next to every estimate. */
export function PaymentPlans({
  links,
  ownerName,
}: {
  links: Clinic["settings"]["paymentPlanLinks"];
  ownerName: string;
}) {
  const t = useTranslations("estimates.plans");
  const tRules = useTranslations("rules");
  return (
    <section aria-labelledby="estimate-plans-title" className="flex max-w-prose flex-col gap-1 text-sm">
      <h3 id="estimate-plans-title" className="font-medium">
        {t("title")}
      </h3>
      <p className="text-muted-foreground">{links.length > 0 ? t("body", { owner: ownerName }) : t("none")}</p>
      {links.length > 0 && (
        <ul>
          {links.map(({ name, url }) => (
            <li key={url}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="-mx-2 inline-flex min-h-11 items-center rounded-sm px-2 text-primary underline underline-offset-4 outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring active:text-foreground"
              >
                {name}
                <span className="sr-only"> {tRules("opensNewTab")}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
