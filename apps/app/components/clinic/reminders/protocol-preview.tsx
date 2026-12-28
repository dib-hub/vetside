import { useFormatter, useTranslations } from "next-intl";
import { useWatch } from "react-hook-form";
import type { Protocol } from "@/lib/clinic/data";
import type { ReminderData } from "@/lib/clinic/reminder-data";
import { keptCount, type QueuedSend, reminderQueue } from "@/lib/clinic/reminders";
import { protocolAudienceSchema } from "@/lib/clinic/setup-schemas";
import { fillTemplate } from "@/lib/clinic/template";
import { useTabList } from "../tab-data";
import type { ProtocolFormState } from "./protocol-fields";

/** Who a protocol reaches with what is in the form now, and what it says to them. */
export function ProtocolPreview({
  form,
  protocol,
  pets,
  reminders: saved,
  templates,
  clinic,
}: Pick<ReminderData, "pets" | "reminders" | "templates" | "clinic"> & {
  form: ProtocolFormState;
  protocol?: Protocol;
}) {
  const t = useTranslations();
  const values = useWatch({ control: form.control });
  const [reminders] = useTabList("reminders", saved);
  const audience = protocolAudienceSchema.safeParse(values);
  const template = templates.find(({ id }) => id === values.templateId);
  const sample = {
    owner_name: t("setup.templates.sample.owner_name"),
    pet_name: t("setup.templates.sample.pet_name"),
    clinic_name: clinic.name,
    visit_time: t("setup.templates.sample.visit_time"),
    link: t("setup.templates.sample.link"),
  };

  // Without an approval yet, it counts from the next one, which could be now.
  const sends = audience.success
    ? reminderQueue(
        [
          {
            id: protocol?.id ?? "",
            status: "active",
            ...audience.data,
            countsFrom: keptCount(protocol, audience.data.trigger),
          },
        ],
        pets,
        reminders,
        clinic.now,
      )
    : [];
  const byPet = [...Map.groupBy(sends, ({ patientId }) => patientId).values()];

  return (
    <div className="flex min-w-0 flex-col gap-8 xl:order-last">
      <section
        aria-labelledby="preview-title"
        className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-6"
      >
        <h2 id="preview-title" className="font-medium">
          {t("reminders.preview.title")}
        </h2>
        <p role="status" className="text-sm text-muted-foreground">
          {!audience.success
            ? t("reminders.preview.incomplete")
            : byPet.length === 0
              ? t("reminders.preview.nobody")
              : t("reminders.preview.count", { count: byPet.length })}
        </p>
        {byPet.length > 0 && (
          <ul className="divide-y divide-border border-y border-border text-sm">
            {byPet.map(([first, ...more]) => (
              <PetRow key={first.patientId} send={first} more={more.length} />
            ))}
          </ul>
        )}
      </section>
      {template && (
        <section
          aria-labelledby="says-title"
          className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-6"
        >
          <div>
            <h2 id="says-title" className="font-medium">
              {t("reminders.preview.message")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("reminders.preview.messageAbout")}</p>
          </div>
          <p className="border-b border-border pb-4 font-medium wrap-break-word">{fillTemplate(template.subject, sample)}</p>
          <p className="max-w-prose wrap-break-word whitespace-pre-line">{fillTemplate(template.body, sample)}</p>
        </section>
      )}
    </div>
  );
}

function PetRow({ send: { petName, ownerName, dueAt, timeZone }, more }: { send: QueuedSend; more: number }) {
  const t = useTranslations("reminders.preview");
  const format = useFormatter();
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
      <span className="min-w-0 wrap-break-word">
        <span className="font-medium">{petName}</span>
        <span className="block text-muted-foreground">{ownerName}</span>
      </span>
      <span className="tabular-nums">
        <time dateTime={dueAt}>
          {format.dateTime(new Date(dueAt), { weekday: "short", month: "short", day: "numeric", timeZone })}
        </time>
        {more > 0 && <span className="block text-muted-foreground">{t("more", { count: more })}</span>}
      </span>
    </li>
  );
}
