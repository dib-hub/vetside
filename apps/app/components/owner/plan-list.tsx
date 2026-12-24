"use client";

import { useOptimistic, startTransition } from "react";
import { cn } from "cn";
import { setPlanItem } from "@/lib/actions/owner";
import type { PlanItem } from "@/lib/owner/types";
import { CheckRow } from "@/components/shared/check-row";
import { List } from "@/components/shared/list";
import { ActionError } from "@/components/shared/problem";
import { useRun } from "@/components/shared/use-run";

export function PlanList({ visitId, items }: { visitId: string; items: PlanItem[] }) {
  const { run, error } = useRun();
  const [shown, tick] = useOptimistic(items, (list, change: { id: string; done: boolean }) =>
    list.map((i) => (i.id === change.id ? { ...i, done: change.done } : i)),
  );
  return (
    <>
      <List>
        {shown.map((item) => (
          <li key={item.id}>
            <CheckRow
              checked={item.done}
              onChange={(e) => {
                const done = e.target.checked;
                startTransition(() => {
                  tick({ id: item.id, done });
                  run(() => setPlanItem(visitId, item.id, done));
                });
              }}
              className="min-h-14 py-4"
            >
              <span>
                <span className={cn("block font-medium", item.done && "text-muted-foreground line-through")}>{item.title}</span>
                <span className="block text-sm text-muted-foreground tabular-nums">{item.detail}</span>
              </span>
            </CheckRow>
          </li>
        ))}
      </List>
      <ActionError error={error} />
    </>
  );
}
