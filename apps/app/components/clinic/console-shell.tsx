import mark from "@repo/ui/brand/mark.svg";
import { getTranslations } from "next-intl/server";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic } from "@/lib/clinic/data";
import { SCREENS } from "@/lib/clinic/screens";
import { AccountMenu } from "./account-menu";
import { ConsoleNav } from "./console-nav";
import { MobileNav } from "./mobile-nav";

async function getShellData() {
  const [staff, clinic] = await Promise.all([getStaff(), getClinic()]);
  const screens = SCREENS.filter((screen) => can(staff.role, screen.capability)).map(({ key, href }) => ({ key, href }));
  return { staff, clinic, screens };
}

async function Brand() {
  const t = await getTranslations("app");
  return (
    <p className="flex items-center gap-3.5 font-display text-xl font-medium tracking-[-0.01em]">
      {/* A mask lets the mark take the text colour, which an <img> cannot. */}
      <span
        aria-hidden
        className="size-7 bg-highlight"
        style={{ mask: `url("${mark.src}") center / contain no-repeat` }}
      />
      {t("name")}
    </p>
  );
}

export async function Sidebar() {
  const { staff, clinic, screens } = await getShellData();
  return (
    <aside
      aria-label={clinic.name}
      className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto bg-inverse px-3 py-6 text-inverse-foreground lg:flex"
    >
      <div className="flex flex-col gap-3 px-3">
        <Brand />
        <p className="text-sm">{clinic.name}</p>
      </div>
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
  const { staff, clinic, screens } = await getShellData();
  return (
    <div
      data-sticky-bar
      className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-border bg-card px-4 text-card-foreground md:px-6 lg:hidden"
    >
      <MobileNav screens={screens} clinicName={clinic.name} />
      <AccountMenu
        name={staff.fullName}
        role={staff.role}
        className="min-w-0 hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring active:bg-muted active:text-foreground"
      />
    </div>
  );
}
