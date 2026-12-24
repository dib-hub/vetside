"use client";

import { ArrowRightIcon, HistoryIcon, SearchXIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useLayoutEffect, useState } from "react";
import { TextField } from "@/components/shared/form-fields";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import type { AuditEntry, AuditValues } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { Filter, type Option, useUrlFilters } from "./filter";

const ENTITIES = ["clinic", "service", "staff", "visit", "intake", "owner_summary", "payment"] as const;
const PERSON_FILTER_ID = "filter-person";

export function AuditLog({
  entries,
  people,
  timeZone,
  currency,
}: {
  entries: AuditEntry[];
  people: Option[];
  timeZone: string;
  currency: string;
}) {
  const t = useTranslations("auditLog");
  const format = useFormatter();
  const [filters, setFilters] = useUrlFilters();
  const person = people.find(({ id }) => id === filters.get("person"))?.id ?? "";
  const entity = ENTITIES.find((name) => name === filters.get("item")) ?? "";
  // Kept here as well as in the URL, which updates a moment late and would undo each typed key.
  const [{ from, to }, setDates] = useState({ from: filters.get("from") ?? "", to: filters.get("to") ?? "" });

  // Next keeps this screen in memory after leaving it, but opens it again with an address without filters.
  useLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address changed while this screen was hidden
    setDates({ from: params.get("from") ?? "", to: params.get("to") ?? "" });
  }, []);

  function changeDates(next: { from: string; to: string }) {
    setDates(next);
    setFilters(next);
  }

  const shown = entries.filter((entry) => {
    const date = dateInZone(entry.at, timeZone);
    return (
      (!person || entry.actorId === person) &&
      (!entity || entry.entity === entity) &&
      (!from || date >= from) &&
      (!to || date <= to)
    );
  });

  if (entries.length === 0) {
    return <StateMessage icon={HistoryIcon} heading="h2" title={t("none.title")} body={t("none.body")} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <Filter
          id={PERSON_FILTER_ID}
          label={t("filters.person")}
          allLabel={t("filters.everyone")}
          options={people}
          value={person}
          onChange={(value) => setFilters({ person: value })}
        />
        <Filter
          id="filter-item"
          label={t("filters.entity")}
          allLabel={t("filters.everything")}
          options={ENTITIES.map((name) => ({ id: name, name: t(`entities.${name}`) }))}
          value={entity}
          onChange={(value) => setFilters({ item: value })}
        />
        <div className="min-w-36 flex-1 sm:w-44 sm:flex-none">
          <TextField
            label={t("filters.from")}
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => changeDates({ from: event.target.value, to })}
          />
        </div>
        <div className="min-w-36 flex-1 sm:w-44 sm:flex-none">
          <TextField
            label={t("filters.to")}
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => changeDates({ from, to: event.target.value })}
          />
        </div>
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {t("shown", { count: shown.length })}
      </p>

      {shown.length === 0 ? (
        <StateMessage icon={SearchXIcon} heading="h2" title={t("empty.title")} body={t("empty.body")}>
          <Button
            variant="outline"
            onClick={() => {
              setFilters({ person: "", item: "" });
              changeDates({ from: "", to: "" });
              // The button that was clicked disappears with the empty state.
              document.getElementById(PERSON_FILTER_ID)?.focus();
            }}
          >
            {t("empty.clear")}
          </Button>
        </StateMessage>
      ) : (
        <ol className="divide-y divide-border border-y border-border">
          {shown.map((entry) => (
            <li key={entry.id} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[14rem_9rem_minmax(0,1fr)]">
              <time dateTime={entry.at} className="font-mono text-sm text-muted-foreground">
                {format.dateTime(new Date(entry.at), {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                  timeZone,
                  timeZoneName: "short",
                })}
              </time>
              <p className="text-sm">{people.find(({ id }) => id === entry.actorId)?.name ?? t("unknownPerson")}</p>
              <div className="text-sm">
                <p className="flex flex-wrap gap-x-2">
                  <span className="font-medium">{entry.item}</span>
                  <span className="text-muted-foreground">
                    {t("what", { entity: t(`entities.${entry.entity}`), action: t(`actions.${entry.action}`) })}
                  </span>
                </p>
                <Changes before={entry.before} after={entry.after} currency={currency} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Changes({
  before,
  after,
  currency,
}: {
  before: AuditValues | null;
  after: AuditValues | null;
  currency: string;
}) {
  const t = useTranslations("auditLog");
  const was = useReadableValues(before, currency);
  const is = useReadableValues(after, currency);
  return (
    <dl className="flex flex-col">
      {is.map(({ field, text }) => {
        const old = was.find((value) => value.field === field)?.text;
        return (
          <div key={field} className="flex flex-wrap items-center gap-x-2">
            <dt className="text-muted-foreground">{t(`fields.${field}`)}</dt>
            <dd className="flex flex-wrap items-center gap-x-2 tabular-nums">
              {old && (
                <>
                  {old}
                  <ArrowRightIcon aria-label={t("changedTo")} role="img" strokeWidth={1.5} className="size-4" />
                </>
              )}
              {text}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function useReadableValues(values: AuditValues | null, currency: string) {
  const t = useTranslations();
  const format = useFormatter();
  if (!values) return [];
  const money = (cents?: number) => cents !== undefined && format.number(cents / 100, { style: "currency", currency });
  const { status, role, priceCents, depositCents, amountCents, durationMin, cancellationCutoffHours, licenseExpiresOn } =
    values;
  const all = [
    { field: "status", text: status && t(`auditLog.statuses.${status}`) },
    { field: "role", text: role && t(`roles.${role}`) },
    { field: "priceCents", text: money(priceCents) },
    { field: "depositCents", text: money(depositCents) },
    { field: "amountCents", text: money(amountCents) },
    { field: "durationMin", text: durationMin !== undefined && t("auditLog.minutes", { count: durationMin }) },
    {
      field: "cancellationCutoffHours",
      text: cancellationCutoffHours !== undefined && t("auditLog.hoursBefore", { count: cancellationCutoffHours }),
    },
    {
      field: "licenseExpiresOn",
      text: licenseExpiresOn && format.dateTime(new Date(licenseExpiresOn), { dateStyle: "medium", timeZone: "UTC" }),
    },
  ] as const;
  return all.flatMap(({ field, text }) => (text ? [{ field, text }] : []));
}
