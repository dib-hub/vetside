"use client";

import { HandHeartIcon, SearchXIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { StateMessage } from "@/components/shared/state-message";
import { Button } from "@/components/ui/button";
import type { Clinic, Estimate, FollowUp, Template, Visit } from "@/lib/clinic/data";
import { addDays, dateInZone } from "@/lib/clinic/dates";
import { careWonBack, dueFollowUps, isOpen } from "@/lib/clinic/follow-ups";
import { useMoney } from "../use-money";
import { Filter, type Option, useUrlFilters } from "../filter";
import { useVisits } from "../schedule-context";
import { useTabList } from "../tab-data";
import { FollowUpCard, type FollowUpItem } from "./follow-up-card";
import { type FollowUpAction, FollowUpPanel } from "./follow-up-panel";

const COLUMNS = ["new", "contacted", "booked", "closed"] as const;
const ASSIGNEE_FILTER_ID = "filter-assignee";
const NO_ONE = "none";

const columnOf = (followUp: FollowUp) => COLUMNS.find((column) => column === followUp.stage) ?? "closed";

/** The declined estimates the clinic tries to win back, by how far each one is. */
export function FollowUpBoard({
  followUps: savedFollowUps,
  estimates: savedEstimates,
  visits: savedVisits,
  phones,
  staff,
  templates,
  clinic,
  viewerId,
  canManage,
  canBook,
  deceasedIds,
}: {
  followUps: FollowUp[];
  estimates: Estimate[];
  visits: Visit[];
  /** The phone number of each owner, by patient id. */
  phones: Record<string, string>;
  staff: Option[];
  templates: Template[];
  clinic: Pick<Clinic, "name" | "now" | "timezone" | "settings">;
  viewerId: string;
  canManage: boolean;
  canBook: boolean;
  /** The patients that have died. */
  deceasedIds: string[];
}) {
  const t = useTranslations("followUps");
  const money = useMoney();
  const [filters, setFilters] = useUrlFilters();
  const [followUps, save] = useTabList("follow-ups", savedFollowUps);
  const [estimates] = useTabList("estimates", savedEstimates);
  const [visits] = useVisits(savedVisits);
  const [openId, setOpenId] = useState<string | null>(null);
  const [action, setAction] = useState<FollowUpAction | null>(null);
  const [done, setDone] = useState<{ action: FollowUpAction; pet: string; followUp: FollowUp } | null>(null);

  // The link on an estimate names a card, which was not on the page yet when the browser looked for it.
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.focus();
  }, []);

  const today = dateInZone(clinic.now, clinic.timezone);
  const month = today.slice(0, 7);
  const won = careWonBack(followUps, month);

  const items = followUps
    .filter((followUp) => isOpen(followUp) || followUp.closedOn?.startsWith(month))
    .flatMap((followUp): FollowUpItem[] => {
      const estimate = estimates.find(({ id }) => id === followUp.estimateId);
      return estimate ? [{ followUp, estimate, visit: visits.find(({ id }) => id === followUp.visitId) ?? null }] : [];
    });
  // The next thing to do comes first, and the last one closed.
  const dayOf = ({ followUp, visit }: FollowUpItem) => followUp.nextActionOn ?? visit?.startsAt ?? "";
  items.sort((a, b) =>
    a.followUp.closedOn && b.followUp.closedOn
      ? b.followUp.closedOn.localeCompare(a.followUp.closedOn)
      : dayOf(a).localeCompare(dayOf(b)),
  );

  const assignees = [{ id: NO_ONE, name: t("filters.noOne") }, ...staff];
  const assignee = assignees.find(({ id }) => id === filters.get("assignee"))?.id ?? "";
  const due = (["now", "week"] as const).find((key) => key === filters.get("due")) ?? "";
  const dueItems = new Set(dueFollowUps(followUps, visits, due === "week" ? addDays(today, 7) : today));
  const shown = items.filter(
    ({ followUp }) =>
      (!assignee || (followUp.assigneeId ?? NO_ONE) === assignee) && (!due || dueItems.has(followUp)),
  );

  const openItem = items.find(({ followUp }) => followUp.id === openId) ?? null;

  function close() {
    setOpenId(null);
    setAction(null);
  }

  function clearFilters() {
    setFilters({ assignee: "", due: "" });
    // The button that was clicked disappears with the empty state.
    document.getElementById(ASSIGNEE_FILTER_ID)?.focus();
  }

  return (
    <>
      <dl className="flex w-full flex-col gap-1 rounded-lg bg-inverse px-5 py-4 text-inverse-foreground sm:w-fit sm:min-w-72">
        <dt className="text-sm">{t("wonBack")}</dt>
        <dd className="font-display text-[1.75rem] leading-9 text-highlight tabular-nums">{money(won.amountCents, clinic.settings.currency)}</dd>
        <dd className="text-sm text-inverse-foreground/80">{t("wonBackCount", { count: won.count })}</dd>
      </dl>

      {items.length === 0 ? (
        <StateMessage icon={HandHeartIcon} heading="h2" title={t("none.title")} body={t("none.body")} />
      ) : (
        <section aria-labelledby="follow-ups-title" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="follow-ups-title" className="font-display text-xl">
                {t("board")}
              </h2>
              <p role="status" className="text-sm text-muted-foreground">
                {t("shown", { count: shown.length })}
              </p>
            </div>
            <div className="flex w-full flex-wrap gap-3 sm:w-auto">
              <Filter
                id={ASSIGNEE_FILTER_ID}
                label={t("filters.assignee")}
                allLabel={t("filters.anyone")}
                options={assignees}
                value={assignee}
                onChange={(value) => setFilters({ assignee: value })}
              />
              <Filter
                id="filter-due"
                label={t("filters.due")}
                allLabel={t("filters.anyDay")}
                options={[
                  { id: "now", name: t("filters.now") },
                  { id: "week", name: t("filters.week") },
                ]}
                value={due}
                onChange={(value) => setFilters({ due: value })}
              />
            </div>
          </div>
          <p role="status" className="text-sm empty:sr-only">
            {done && t(`done.${done.action}`, { pet: done.pet, column: t(`columns.${columnOf(done.followUp)}`) })}
          </p>

          {shown.length === 0 ? (
            <StateMessage icon={SearchXIcon} heading="h3" title={t("empty.title")} body={t("empty.body")}>
              <Button variant="outline" onClick={clearFilters}>
                {t("empty.clear")}
              </Button>
            </StateMessage>
          ) : (
            <div className="grid items-start gap-x-3 gap-y-8 md:grid-cols-2 xl:grid-cols-4">
              {COLUMNS.map((column) => {
                const columnItems = shown.filter(({ followUp }) => columnOf(followUp) === column);
                return (
                  <section key={column} aria-labelledby={`follow-ups-${column}`} className="min-w-0 rounded-lg bg-muted p-3">
                    <h3
                      id={`follow-ups-${column}`}
                      className="mb-3 flex items-baseline justify-between gap-2 text-sm font-semibold"
                    >
                      {t(`columns.${column}`)}
                      <span className="font-mono text-sm font-normal text-muted-foreground">{columnItems.length}</span>
                    </h3>
                    {columnItems.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {assignee || due ? t("emptyColumnFiltered") : t(`emptyColumns.${column}`)}
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-3">
                        {columnItems.map((item) => (
                          <li key={item.followUp.id}>
                            <FollowUpCard
                              item={item}
                              assigneeName={staff.find(({ id }) => id === item.followUp.assigneeId)?.name ?? null}
                              today={today}
                              timeZone={clinic.timezone}
                              hasDied={deceasedIds.includes(item.followUp.patientId)}
                              onOpen={() => setOpenId(item.followUp.id)}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </section>
      )}

      <FollowUpPanel
        item={openItem}
        action={action}
        phone={openItem ? (phones[openItem.followUp.patientId] ?? "") : ""}
        staff={staff}
        visits={visits}
        templates={templates}
        clinic={clinic}
        viewerId={viewerId}
        canManage={canManage}
        canBook={canBook}
        hasDied={openItem !== null && deceasedIds.includes(openItem.followUp.patientId)}
        focusAfter={ASSIGNEE_FILTER_ID}
        onAction={setAction}
        onSave={({ followUp, estimate }, change) => {
          const changed = { ...followUp, ...change };
          save(changed);
          if (action) setDone({ action, pet: estimate.petName, followUp: changed });
          close();
        }}
        onClose={close}
      />
    </>
  );
}
