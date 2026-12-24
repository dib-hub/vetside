"use client";

import { BellRingIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { StateMessage } from "@/components/shared/state-message";
import { PROTOCOL_TONE, StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { ReminderData } from "@/lib/clinic/reminder-data";
import { RowLink } from "../row-link";
import { useTabList } from "../tab-data";
import { useProtocolText } from "./protocol-text";
import { ReminderQueue } from "./reminder-queue";

/** The protocols of the clinic, and what they send. */
export function ReminderScreen({ protocols: saved, services, viewer, ...data }: ReminderData) {
  const t = useTranslations();
  const [protocols] = useTabList("protocols", saved);
  const about = useProtocolText(services);
  const addProtocol = viewer.canDraft && (
    <Button asChild>
      <Link href="/clinic/reminders/new">
        <PlusIcon aria-hidden strokeWidth={1.5} />
        {t("reminders.newProtocol")}
      </Link>
    </Button>
  );

  return (
    <>
      <section aria-labelledby="protocols-title" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="protocols-title" className="font-display text-xl">
            {t("reminders.protocols")}
          </h2>
          {protocols.length > 0 && addProtocol}
        </div>
        {protocols.length === 0 ? (
          <StateMessage
            heading="h3"
            icon={BellRingIcon}
            title={t("reminders.noProtocols.title")}
            body={t("reminders.noProtocols.body")}
          >
            {addProtocol}
          </StateMessage>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {protocols.map((protocol) => (
              <li key={protocol.id}>
                <RowLink href={`/clinic/reminders/${protocol.id}`} title={protocol.name} about={about(protocol)}>
                  <StatusBadge tone={PROTOCOL_TONE[protocol.status]}>{t(`status.protocol.${protocol.status}`)}</StatusBadge>
                </RowLink>
              </li>
            ))}
          </ul>
        )}
      </section>
      <ReminderQueue protocols={protocols} viewer={viewer} {...data} />
    </>
  );
}
