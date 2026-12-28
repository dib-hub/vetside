import { STATUS, type Status } from "@repo/core";
import { CalendarCheckIcon } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import type { Protocol, Reminder } from "@/lib/clinic/data";
import type { ReminderData } from "@/lib/clinic/reminder-data";
import { type QueuedSend, reminderQueue } from "@/lib/clinic/reminders";
import { Filter, useUrlFilters } from "../filter";
import { useTabList } from "../tab-data";

type Row = QueuedSend & { reminder?: Reminder };

/** What goes out in the next 30 days, what someone skipped and what was sent. */
export function ReminderQueue({
  protocols,
  reminders: saved,
  pets,
  people,
  clinic,
  viewer,
}: Pick<ReminderData, "reminders" | "pets" | "people" | "clinic" | "viewer"> & { protocols: Protocol[] }) {
  const t = useTranslations("reminders.queue");
  const format = useFormatter();
  const [searchParams, setFilters] = useUrlFilters();
  const [reminders, saveReminder] = useTabList("reminders", saved);
  const [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const show: Status<"reminder"> = STATUS.reminder.find((status) => status === searchParams.get("show")) ?? "queued";

  const rows: Row[] =
    show === "queued"
      ? reminderQueue(protocols, pets, reminders, clinic.now)
      : reminders
          .filter(({ status }) => status === show)
          .flatMap((reminder) => {
            const pet = pets.find(({ id }) => id === reminder.patientId);
            // A pet that died or is no longer shared with the clinic is not shown.
            return pet ? { ...reminder, petName: pet.name, ownerName: pet.ownerName, timeZone: pet.timeZone, reminder } : [];
          })
          .sort((a, b) => b.dueAt.localeCompare(a.dueAt) || a.petName.localeCompare(b.petName));

  // The row leaves the list with its button, so the focus goes to the heading.
  function finish(text: string) {
    setMessage(text);
    heading.current?.focus();
  }

  function skip({ protocolId, patientId, dueAt, petName }: Row) {
    const id = reminders.find((item) => item.protocolId === protocolId && item.patientId === patientId && item.dueAt === dueAt)?.id;
    saveReminder({
      id: id ?? crypto.randomUUID(),
      protocolId,
      patientId,
      dueAt,
      status: "skipped",
      skippedById: viewer.id,
    });
    finish(t("wasSkipped", { pet: petName }));
  }

  // Without what was skipped or sent, so it says which skipped ones can still go out.
  const allSends = show === "skipped" ? reminderQueue(protocols, pets, [], clinic.now) : [];
  /** False when its protocol was paused or now sends on another day. */
  const comesBack = (reminder: Reminder) =>
    allSends.some(
      ({ protocolId, patientId, dueAt }) =>
        protocolId === reminder.protocolId && patientId === reminder.patientId && dueAt === reminder.dueAt,
    );

  function restore(reminder: Reminder, petName: string) {
    saveReminder({ ...reminder, status: "queued", skippedById: null });
    finish(t("wasRestored", { pet: petName }));
  }

  return (
    <section aria-labelledby="queue-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="queue-title" ref={heading} tabIndex={-1} className="scroll-mt-20 font-display text-xl outline-none">
            {t("title")}
          </h2>
          <p className="max-w-prose text-muted-foreground">{t("about")}</p>
        </div>
        <Filter
          id="show-reminders"
          label={t("show")}
          options={STATUS.reminder.map((id) => ({ id, name: t(`filters.${id}`) }))}
          value={show}
          onChange={(value) => {
            setMessage("");
            setFilters({ show: value === "queued" ? "" : value });
          }}
        />
      </div>
      <p role="status" className="text-sm">
        {[message, t("count", { count: rows.length })].filter(Boolean).join(" ")}
      </p>
      {rows.length === 0 ? (
        <StateMessage
          heading="h3"
          icon={CalendarCheckIcon}
          title={t(`empty.${show}.title`)}
          body={t(`empty.${show}.body`)}
        >
          {show !== "queued" && (
            <Button
              variant="outline"
              onClick={() => {
                setFilters({ show: "" });
                // The button goes away with the empty list.
                heading.current?.focus();
              }}
            >
              {t("showQueued")}
            </Button>
          )}
        </StateMessage>
      ) : (
        <ul className="@container divide-y divide-border border-y border-border">
          {rows.map((row) => {
            const { protocolId, patientId, dueAt, petName, ownerName, timeZone, reminder } = row;
            const protocol = protocols.find(({ id }) => id === protocolId)?.name ?? "";
            const about = t("skipFor", { pet: petName, protocol });
            const skippedBy = people.find(({ id }) => id === reminder?.skippedById)?.name;
            const canRestore = reminder?.status === "skipped" && comesBack(reminder);
            return (
              <li
                key={`${protocolId} ${patientId} ${dueAt}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 px-2 py-2 @2xl:grid-cols-[12rem_minmax(0,1fr)_minmax(0,1.5fr)_auto]"
              >
                <time dateTime={dueAt} className="col-span-full text-sm tabular-nums @2xl:col-span-1">
                  {format.dateTime(new Date(dueAt), {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                    timeZone,
                    timeZoneName: "short",
                  })}
                </time>
                <Link
                  href={`/clinic/patients/${patientId}`}
                  className="col-span-full min-w-0 rounded-sm wrap-break-word outline-none hover:text-primary-hover hover:underline focus-visible:ring-2 focus-visible:ring-ring active:text-foreground @2xl:col-span-1"
                >
                  <span className="block font-medium text-primary">{petName}</span>
                  <span className="block text-sm text-muted-foreground">{ownerName}</span>
                </Link>
                <p className="min-w-0 text-sm wrap-break-word">
                  {protocol}
                  {skippedBy && <span className="block text-muted-foreground">{t("skippedBy", { name: skippedBy })}</span>}
                </p>
                {viewer.canDraft && show === "queued" && (
                  <Button variant="outline" onClick={() => skip(row)}>
                    {t("skip")} <span className="sr-only">{about}</span>
                  </Button>
                )}
                {viewer.canDraft && reminder && canRestore && (
                  <Button variant="outline" onClick={() => restore(reminder, petName)}>
                    {t("restore")} <span className="sr-only">{about}</span>
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
