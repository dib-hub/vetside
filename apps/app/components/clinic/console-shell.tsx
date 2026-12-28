import { getTranslations } from "next-intl/server";
import { Brand } from "@/components/shared/brand";
import { can, mayOpen } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getNotifications } from "@/lib/clinic/data";
import { NOTIFICATION_RULES } from "@/lib/clinic/notifications";
import { SCREENS } from "@/lib/clinic/screens";
import { AccountMenu } from "./account-menu";
import { ConsoleNav } from "./console-nav";
import { MobileNav } from "./mobile-nav";
import { NotificationBell } from "./notifications/notification-bell";
import { QuickSearchButton, QuickSearchWindow } from "./quick-search";

async function getShellData() {
  const [staff, clinic] = await Promise.all([getStaff(), getClinic()]);
  // By role alone: a screen that the plan does not have says what it does.
  const screens = SCREENS.filter((screen) => mayOpen(staff.role, screen.capability)).map(({ key, href }) => ({ key, href }));
  return { staff, clinic, screens };
}

const READ_ALERTS_SHOWN = 50;

/** What happened that the viewer may open, also while the console is read only. Old alerts are left out once they are read. */
async function Bell({ className }: { className: string }) {
  const [staff, clinic] = await Promise.all([getStaff(), getClinic()]);
  const saved = (await getNotifications(staff.id)).filter(({ kind }) =>
    can({ ...staff, isReadOnly: false }, NOTIFICATION_RULES[kind].capability),
  );
  const read = saved.filter(({ readAt }) => readAt !== null).slice(0, READ_ALERTS_SHOWN);
  const shown = saved.filter((alert) => alert.readAt === null || read.includes(alert));
  return <NotificationBell saved={shown} staffId={staff.id} now={clinic.now} className={className} />;
}

/** Every role can search; what it finds depends on the role. */
export async function QuickSearch() {
  const { screens } = await getShellData();
  return <QuickSearchWindow screens={screens} />;
}

export async function Sidebar() {
  const [{ staff, clinic, screens }, t] = await Promise.all([getShellData(), getTranslations("quickSearch")]);
  return (
    <aside
      aria-label={clinic.name}
      className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto bg-inverse px-3 py-6 text-inverse-foreground lg:flex"
    >
      <div className="flex flex-col gap-3 pl-3">
        <div className="flex items-center justify-between gap-2">
          <Brand />
          <Bell className="hover:bg-inverse-foreground/10 focus-visible:ring-highlight active:bg-inverse-foreground/15" />
        </div>
        <p className="text-sm">{clinic.name}</p>
      </div>
      <QuickSearchButton className="justify-start border-inverse-foreground/40 px-3 hover:bg-inverse-foreground/10 focus-visible:ring-highlight active:bg-inverse-foreground/15">
        <span className="flex-1 text-left">{t("open")}</span>
        <kbd aria-hidden className="font-sans text-xs">{t("shortcut")}</kbd>
      </QuickSearchButton>
      <ConsoleNav screens={screens} />
      <AccountMenu
        name={staff.fullName}
        role={staff.role}
        className="mt-auto w-full hover:bg-inverse-foreground/10 focus-visible:ring-highlight active:bg-inverse-foreground/15"
      />
    </aside>
  );
}

export async function MobileBar() {
  const [{ staff, clinic, screens }, t] = await Promise.all([getShellData(), getTranslations("quickSearch")]);
  return (
    <div
      data-sticky-bar
      className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-border bg-card px-4 text-card-foreground md:px-6 lg:hidden"
    >
      <div className="flex gap-3">
        <MobileNav screens={screens} clinicName={clinic.name} />
        <QuickSearchButton className="border-input bg-card hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring active:border-ring">
          <span className="sr-only">{t("open")}</span>
        </QuickSearchButton>
        <Bell className="hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring active:bg-muted active:text-foreground" />
      </div>
      <AccountMenu
        name={staff.fullName}
        role={staff.role}
        className="min-w-0 hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring active:bg-muted active:text-foreground"
      />
    </div>
  );
}
