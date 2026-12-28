import { Suspense, type ReactNode } from "react";
import { Nav } from "@/components/owner/nav";
import { ReadOnOpen } from "@/components/owner/read-on-open";
import { getUnreadLinks, getViewer } from "@/lib/owner/queries";

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <div className="pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
      <Suspense fallback={<div className="h-16 md:h-20" />}>
        <NavForViewer />
      </Suspense>
      {children}
    </div>
  );
}

async function NavForViewer() {
  const { unread, role, deletion_requested_at } = await getViewer();
  // Like a sitter, someone whose account is closed has only Home, so there is no menu.
  if (role === "sitter" || deletion_requested_at !== null) return <Nav unread={unread} sitter />;
  return <><Nav unread={unread} sitter={false} /><ReadOnOpen unread={await getUnreadLinks()} /></>;
}
