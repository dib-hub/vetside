"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { notFound, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import type { Protocol } from "@/lib/clinic/data";
import type { ReminderData } from "@/lib/clinic/reminder-data";
import { keptCount } from "@/lib/clinic/reminders";
import { protocolFormSchema } from "@/lib/clinic/setup-schemas";
import { ScreenHeader } from "../screen-header";
import { SetupForm } from "../setup/setup-form";
import { useTabList } from "../tab-data";
import { ProtocolApproval } from "./protocol-approval";
import { ProtocolFields } from "./protocol-fields";
import { ProtocolPreview } from "./protocol-preview";
import { useProtocolText } from "./protocol-text";

export type ProtocolValues = z.input<typeof protocolFormSchema>;

const EMPTY: ProtocolValues = {
  name: "",
  species: [],
  minAgeMonths: "",
  maxAgeMonths: "",
  trigger: { kind: "after_vaccine", vaccine: "", days: "" },
  channels: ["in_app", "email"],
  templateId: "",
};

function toValues({ name, species, minAgeMonths, maxAgeMonths, trigger, channels, templateId }: Protocol): ProtocolValues {
  return {
    name,
    species,
    minAgeMonths: String(minAgeMonths ?? ""),
    maxAgeMonths: String(maxAgeMonths ?? ""),
    trigger:
      trigger.kind === "at_age" ? { ...trigger, months: String(trigger.months) } : { ...trigger, days: String(trigger.days) },
    channels,
    templateId,
  };
}

/** A saved protocol, or one that was made in this tab. */
export function ProtocolScreen({ id, ...data }: ReminderData & { id: string }) {
  const t = useTranslations("reminders");
  const about = useProtocolText(data.services);
  const [protocols] = useTabList("protocols", data.protocols);
  const protocol = protocols.find((item) => item.id === id);
  if (!protocol) notFound();
  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ScreenHeader title={protocol.name} about={about(protocol)} back={{ href: "/clinic/reminders", label: t("back") }} />
      <ProtocolForm protocol={protocol} {...data} />
    </div>
  );
}

export function NewProtocol(data: ReminderData) {
  const [protocols] = useTabList("protocols", data.protocols);
  // Next keeps this page in memory. The key gives the next new protocol an empty form.
  return <ProtocolForm key={protocols.length} {...data} />;
}

function ProtocolForm({ protocol, ...data }: ReminderData & { protocol?: Protocol }) {
  const t = useTranslations("reminders.form");
  const router = useRouter();
  const [, saveProtocol] = useTabList("protocols", data.protocols);
  const form = useForm({
    resolver: zodResolver(protocolFormSchema),
    defaultValues: protocol ? toValues(protocol) : EMPTY,
  });
  const { isDirty } = form.formState;

  function save(values: z.output<typeof protocolFormSchema>) {
    // Without a change there is nothing for a vet to look at again.
    if (protocol && !isDirty) return;
    const id = protocol?.id ?? crypto.randomUUID();
    saveProtocol({
      id,
      ...values,
      status: "draft",
      approvedById: null,
      approvedAt: null,
      countsFrom: keptCount(protocol, values.trigger),
    });
    if (!protocol) router.push(`/clinic/reminders/${id}`);
  }

  const preview = <ProtocolPreview form={form} protocol={protocol} {...data} />;

  return (
    <>
      {protocol && <ProtocolApproval protocol={protocol} hasChanges={isDirty} onSave={saveProtocol} {...data} />}
      <div className="grid items-start gap-8 xl:grid-cols-2">
        {/* On a narrow screen a vet reads this before the form, because it is what they approve. */}
        {protocol && preview}
        <SetupForm
          form={form}
          onSave={save}
          isSecondary={protocol?.status === "draft" && data.viewer.canApprove}
          saveLabel={protocol ? undefined : t("create")}
        >
          <ProtocolFields form={form} {...data} />
          {protocol?.approvedAt && <p className="text-sm text-muted-foreground">{t("changes")}</p>}
        </SetupForm>
        {!protocol && preview}
      </div>
    </>
  );
}
