import { Suspense, type ReactNode } from "react";
import { Nav } from "@/components/owner/nav";
import { getViewer } from "@/lib/owner/queries";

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
  const { unread, role } = await getViewer();
  return <Nav unread={unread} sitter={role === "sitter"} />;
}
