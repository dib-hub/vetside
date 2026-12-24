import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { MobileBar, QuickSearch, Sidebar } from "@/components/clinic/console-shell";
import { IdleLock } from "@/components/clinic/idle-lock";
import { QuickSearchProvider } from "@/components/clinic/quick-search";
import { ScheduleProvider } from "@/components/clinic/schedule-context";
import { VisitFilesProvider } from "@/components/clinic/visit-files";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-3 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t("common.skipToContent")}
      </a>
      <QuickSearchProvider>
        <Suspense fallback={<div className="hidden bg-inverse lg:block" />}>
          <Sidebar />
        </Suspense>
        <div className="min-w-0">
          {/* `contents` keeps the landmark without a box, so the bar inside can stay sticky for the whole page. */}
          <header className="contents">
            <Suspense fallback={<div className="h-16 border-b border-border bg-card lg:hidden" />}>
              <MobileBar />
            </Suspense>
            <p className="border-b border-border bg-muted px-4 py-2 text-xs text-foreground md:px-6">
              {t("console.demoNotice")}
            </p>
          </header>
          <main id="main" tabIndex={-1} className="px-4 py-6 outline-none md:px-6">
            <ScheduleProvider>
              <VisitFilesProvider>{children}</VisitFilesProvider>
            </ScheduleProvider>
          </main>
        </div>
        <Suspense fallback={null}>
          <QuickSearch />
        </Suspense>
      </QuickSearchProvider>
      <IdleLock />
    </div>
  );
}
