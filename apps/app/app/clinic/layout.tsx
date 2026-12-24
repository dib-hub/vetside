import { NextIntlClientProvider } from "next-intl";
import { ScheduleProvider } from "@/components/clinic/schedule-context";
import { TabDataProvider } from "@/components/clinic/tab-data";
import { VisitFilesProvider } from "@/components/clinic/visit-files";
import { clinicMessages } from "@/lib/clinic/browser-messages";

/** Above the console and the screens without a sidebar, so what changed in this tab is the same on both. */
export default async function ClinicLayout({ children }: { children: React.ReactNode }) {
  return (
    <NextIntlClientProvider messages={await clinicMessages()}>
      <TabDataProvider>
        <ScheduleProvider>
          <VisitFilesProvider>{children}</VisitFilesProvider>
        </ScheduleProvider>
      </TabDataProvider>
    </NextIntlClientProvider>
  );
}
