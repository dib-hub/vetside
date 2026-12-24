import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { CatchInstall } from "@/components/owner/install-prompt";
import { OfflineBanner } from "@/components/owner/offline-banner";
import { Announcer } from "@/components/shared/announcer";

export default async function OwnerLayout({ children }: { children: ReactNode }) {
  const { shared, owner } = await getMessages(); // the browser gets only this area's text
  return (
    <NextIntlClientProvider messages={{ shared, owner }}>
      <CatchInstall />
      <OfflineBanner />
      <Announcer />
      {children}
    </NextIntlClientProvider>
  );
}
