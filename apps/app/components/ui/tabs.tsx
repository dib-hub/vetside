"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { cn } from "cn";
import { Tabs as TabsPrimitive } from "radix-ui";

export const Tabs = TabsPrimitive.Root;
export const TabsContent = TabsPrimitive.Content;

export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  const list = useRef<HTMLDivElement>(null);
  // On a phone the open tab can start outside the row. Only the row scrolls, never the page.
  useEffect(() => {
    const open = list.current?.querySelector("[data-state=active]");
    if (list.current && open) list.current.scrollLeft += open.getBoundingClientRect().right - list.current.getBoundingClientRect().right;
  }, []);
  return <TabsPrimitive.List ref={list} data-slot="tabs-list" className={cn("flex gap-4 border-b md:gap-8", className)} {...props} />;
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "-mb-px min-h-11 min-w-11 shrink-0 border-b-2 border-transparent text-base font-medium whitespace-nowrap text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:text-foreground data-[state=active]:border-primary data-[state=active]:font-semibold data-[state=active]:text-foreground",
        className,
      )}
      {...props}
    />
  );
}
