import { ScheduleProvider } from "@/components/clinic/schedule-context";
import { TabDataProvider } from "@/components/clinic/tab-data";
import { VisitFilesProvider } from "@/components/clinic/visit-files";

/** Above the console and the screens without a sidebar, so what changed in this tab is the same on both. */
export default function ClinicLayout({ children }: { children: React.ReactNode }) {
  return (
    <TabDataProvider>
      <ScheduleProvider>
        <VisitFilesProvider>{children}</VisitFilesProvider>
      </ScheduleProvider>
    </TabDataProvider>
  );
}
