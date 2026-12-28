import { Suspense, type ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { OpenAccessBanner, OpenAccessBoundary, WatchOpenAccess } from "@/components/admin/break-glass";
import { AdminNav, MenuBoundary } from "@/components/admin/nav";
import { SessionWatcher } from "@/components/shared/auth/session-watcher";
import { Announcer } from "@/components/shared/announcer";
import { getAdmin, getOpenSession } from "@/lib/admin/queries";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { shared, admin } = await getMessages(); // the browser gets only this area's text
  return (
    <NextIntlClientProvider messages={{ shared, admin }}>
      <div className="grid min-h-svh grid-cols-[minmax(0,1fr)] content-start lg:grid-cols-[15rem_minmax(0,1fr)] lg:content-stretch">
        <Suspense fallback={<div className="min-h-24 bg-inverse lg:min-h-svh" />}>
          <MenuBoundary><Menu /></MenuBoundary>
        </Suspense>
        <div className="min-w-0">
          <Suspense fallback={null}>
            <OpenAccessBoundary><OpenAccess /></OpenAccessBoundary>
          </Suspense>
          <Announcer />
          <SessionWatcher />
          {children}
        </div>
      </div>
    </NextIntlClientProvider>
  );
}

async function Menu() {
  return <AdminNav name={(await getAdmin()).name} />;
}

/** Shown on every admin page while break-glass is open, so nobody forgets it. */
async function OpenAccess() {
  const { admin, session } = await getOpenSession();
  return (
    <>
      <WatchOpenAccess shown={session?.id ?? null} />
      {session && <OpenAccessBanner key={session.id} session={session} serverNow={admin.now} />}
    </>
  );
}
