import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { PageHeader } from "@/components/shared/page-header";

/** The width every owner page and the menu share: the whole screen, up to 1920px. */
export const frame = "mx-auto w-full max-w-[120rem] px-4 md:px-8 xl:px-16";

/** Designed at 375px first. Pages use Columns to fill a wide screen; `narrow` is for one question at a time. */
export function Page({ children, narrow, ...header }: ComponentProps<typeof PageHeader> & { children: ReactNode; narrow?: boolean }) {
  return (
    <main className={cn(frame, "grid grid-cols-[minmax(0,1fr)] content-start gap-8 py-6 md:gap-12 md:py-8", narrow && "max-w-2xl md:py-12")}>
      <PageHeader {...header} />
      {children}
    </main>
  );
}
