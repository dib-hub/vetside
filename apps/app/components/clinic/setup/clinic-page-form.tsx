"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { TextareaField, TextField } from "@/components/shared/form-fields";
import type { Clinic, ClinicPage, StaffMember } from "@/lib/clinic/data";
import type { SetupStepKey } from "@/lib/clinic/setup";
import { clinicPageSchema } from "@/lib/clinic/setup-schemas";
import { ClinicPagePreview } from "./clinic-page-preview";
import { ImageField } from "./image-field";
import { ItemList } from "./item-list";
import { PublishCard } from "./publish-card";
import { SetupForm, useFields } from "./setup-form";

export type TeamMember = Pick<
  StaffMember,
  "id" | "fullName" | "role" | "credentials" | "species" | "languages" | "bio"
>;

/** The text, photos and questions on the clinic's public page, with a preview. */
export function ClinicPageForm({
  page,
  clinic,
  team,
  savedSteps,
}: {
  page: ClinicPage;
  clinic: Pick<Clinic, "name" | "slug" | "locations">;
  team: TeamMember[];
  savedSteps: SetupStepKey[];
}) {
  const t = useTranslations("clinicPage");
  const form = useForm({ resolver: zodResolver(clinicPageSchema), defaultValues: page });
  const field = useFields(form);
  const photos = useFieldArray({ control: form.control, name: "photos", keyName: "key" });
  const questions = useFieldArray({ control: form.control, name: "questions", keyName: "key" });
  const [intro, shownPhotos, shownQuestions] = useWatch({ control: form.control, name: ["intro", "photos", "questions"] });

  return (
    <div className="flex flex-col gap-8">
      <PublishCard slug={clinic.slug} savedSteps={savedSteps} hasChanges={form.formState.isDirty} />
      <SetupForm form={form}>
        <TextareaField label={t("intro")} hint={t("introHint")} rows={4} {...field("intro")} />
        <section aria-labelledby="photos-title" className="flex flex-col gap-3">
          <h2 id="photos-title" className="font-display text-xl">
            {t("photos.title")}
          </h2>
          <ItemList
            items={photos.fields}
            title={(number) => t("photos.item", { number })}
            removeLabel={(number) => t("photos.remove", { number })}
            addLabel={t("photos.add")}
            emptyText={t("photos.empty")}
            onAdd={() => photos.append({ url: "", alt: "" })}
            onRemove={photos.remove}
          >
            {(index) => {
              const { ref, error } = field(`photos.${index}.url`);
              return (
                <div className="grid items-start gap-6 md:grid-cols-2">
                  <ImageField
                    label={t("photos.image", { number: index + 1 })}
                    error={error}
                    currentUrl={shownPhotos[index]?.url}
                    buttonRef={ref}
                    onChoose={(url) =>
                      form.setValue(`photos.${index}.url`, url, {
                        shouldDirty: true,
                        shouldValidate: form.formState.isSubmitted,
                      })
                    }
                  />
                  <TextField label={t("photos.about")} hint={t("photos.aboutHint")} {...field(`photos.${index}.alt`)} />
                </div>
              );
            }}
          </ItemList>
        </section>
        <section aria-labelledby="questions-title" className="flex flex-col gap-3">
          <h2 id="questions-title" className="font-display text-xl">
            {t("questions.title")}
          </h2>
          <ItemList
            items={questions.fields}
            title={(number) => t("questions.item", { number })}
            removeLabel={(number) => t("questions.remove", { number })}
            addLabel={t("questions.add")}
            emptyText={t("questions.empty")}
            onAdd={() => questions.append({ question: "", answer: "" })}
            onRemove={questions.remove}
          >
            {(index) => (
              <div className="flex flex-col gap-4">
                <TextField label={t("questions.question")} {...field(`questions.${index}.question`)} />
                <TextareaField label={t("questions.answer")} rows={3} {...field(`questions.${index}.answer`)} />
              </div>
            )}
          </ItemList>
        </section>
      </SetupForm>
      <ClinicPagePreview
        clinic={clinic}
        team={team}
        page={{ intro, photos: shownPhotos, questions: shownQuestions }}
      />
    </div>
  );
}
