import { useFormatter, useTranslations } from "next-intl";
import type { Clinic, ClinicPage } from "@/lib/clinic/data";
import { formatPhone } from "@/lib/clinic/phone";
import type { TeamMember } from "./clinic-page-form";

/** What owners will see on the public page. */
export function ClinicPagePreview({
  clinic,
  team,
  page,
}: {
  clinic: Pick<Clinic, "name" | "locations">;
  team: TeamMember[];
  page: ClinicPage;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const photos = page.photos.filter(({ url }) => url);
  const questions = page.questions.filter(({ question }) => question.trim());

  return (
    <section aria-labelledby="page-preview-title" className="flex flex-col gap-4">
      <div>
        <h2 id="page-preview-title" className="font-display text-xl">
          {t("clinicPage.preview.title")}
        </h2>
        <p className="max-w-prose text-sm text-muted-foreground">{t("clinicPage.preview.about")}</p>
      </div>
      <div className="flex flex-col gap-8 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-8">
        <div className="flex flex-col gap-3">
          <h3 className="font-display text-[1.75rem] leading-9 text-balance">{clinic.name}</h3>
          <p className="max-w-prose wrap-break-word whitespace-pre-line">{page.intro}</p>
        </div>

        {photos.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2">
            {photos.map(({ url, alt }) => (
              <li key={url}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a picture in this tab has no address to optimize */}
                <img src={url} alt={alt} className="aspect-3/2 w-full rounded-md border border-border object-cover" />
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-4">
          <h4 className="font-medium">{t("clinicPage.preview.team")}</h4>
          {team.length === 0 && <p className="text-sm text-muted-foreground">{t("clinicPage.preview.noTeam")}</p>}
          <ul className="grid gap-6 sm:grid-cols-2">
            {team.map(({ id, fullName, role, credentials, bio, species, languages }) => (
              <li key={id} className="flex flex-col gap-1 text-sm">
                <p className="text-base font-medium">{fullName}</p>
                <p className="text-muted-foreground">
                  {credentials ? t(`setup.staff.credentialNames.${credentials}`) : t(`roles.${role}`)}
                </p>
                {bio && <p className="wrap-break-word">{bio}</p>}
                {species.length > 0 && (
                  <p>{t("clinicPage.preview.sees", { species: format.list(species.map((name) => t(`species.${name}`))) })}</p>
                )}
                {languages.length > 0 && (
                  <p>
                    {t("clinicPage.preview.speaks", { languages: format.list(languages.map((name) => t(`languages.${name}`))) })}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>

        {questions.length > 0 && (
          <div className="flex flex-col gap-4">
            <h4 className="font-medium">{t("clinicPage.preview.questions")}</h4>
            <dl className="flex max-w-prose flex-col gap-4">
              {questions.map(({ question, answer }, index) => (
                <div key={index}>
                  <dt className="font-medium wrap-break-word">{question}</dt>
                  <dd className="wrap-break-word whitespace-pre-line">{answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="flex flex-col gap-4">
          <h4 className="font-medium">{t("clinicPage.preview.locations")}</h4>
          <ul className="grid gap-6 sm:grid-cols-2">
            {clinic.locations.map(({ id, name, address, phone }) => (
              <li key={id} className="text-sm">
                <p className="text-base font-medium">{name}</p>
                <p>{address}</p>
                <p className="tabular-nums">{formatPhone(phone)}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
