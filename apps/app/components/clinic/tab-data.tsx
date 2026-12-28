"use client";

import { createContext, useContext, useState } from "react";

type Item = { id: string };
type TabData = { changes: Record<string, Item[]>; save: (list: string, item: Item) => void };

const TabDataContext = createContext<TabData | null>(null);

/**
 * What changed in the lists of the console, so every screen shows the same.
 * shortcut: the changes live in this tab only, replace them with server actions when the backend exists.
 */
export function TabDataProvider({ children }: { children: React.ReactNode }) {
  const [changes, setChanges] = useState<TabData["changes"]>({});
  function save(list: string, item: Item) {
    setChanges((previous) => ({
      ...previous,
      [list]: [...(previous[list] ?? []).filter(({ id }) => id !== item.id), item],
    }));
  }
  return <TabDataContext value={{ changes, save }}>{children}</TabDataContext>;
}

/** A saved list with the changes of this tab. Saving an item replaces the one with its id, or adds it at the end. */
export function useTabList<T extends Item>(list: string, saved: T[]) {
  const data = useContext(TabDataContext);
  if (!data) throw new Error("This component needs a TabDataProvider around it");
  // Only this hook writes to a list, always with the type it is read with.
  const changed = (data.changes[list] ?? []) as T[];
  const items = [
    ...saved.map((item) => changed.find(({ id }) => id === item.id) ?? item),
    ...changed.filter(({ id }) => !saved.some((item) => item.id === id)),
  ];
  return [items, (item: T) => data.save(list, item)] as const;
}
