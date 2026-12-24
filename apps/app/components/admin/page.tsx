import type { ComponentProps, ReactNode } from "react";
import { PageHeader } from "@/components/shared/page-header";

/** Designed at 1280px, usable at 768px and on a phone. */
export function AdminPage({ children, ...header }: ComponentProps<typeof PageHeader> & { children?: ReactNode }) {
  return (
    <main className="grid w-full max-w-[120rem] grid-cols-[minmax(0,1fr)] content-start gap-12 px-4 py-6 md:px-12 md:py-12">
      <PageHeader {...header} />
      {children}
    </main>
  );
}
