import { NextIntlClientProvider } from "next-intl";
import { consoleMessages } from "@/i18n/console-messages";
import { ScheduleProvider } from "@/components/clinic/schedule-context";
import { SessionWatcher } from "@/components/shared/auth/session-watcher";
import { TabDataProvider } from "@/components/clinic/tab-data";
import { VisitFilesProvider } from "@/components/clinic/visit-files";

/** Above the console and the screens without a sidebar, so what changed in this tab is the same on both. */
export default async function ClinicLayout({ children }: { children: React.ReactNode }) {
  return (
    <NextIntlClientProvider messages={await consoleMessages()}>
      <SessionWatcher />
      <TabDataProvider>
        <ScheduleProvider>
          <VisitFilesProvider>{children}</VisitFilesProvider>
        </ScheduleProvider>
      </TabDataProvider>
    </NextIntlClientProvider>
  );
}
